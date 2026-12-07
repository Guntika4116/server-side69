// Run: node --env-file=.env tests/parcels-flow.mjs
// All mutations are confined to a temporary parcels table and rolled back.
import assert from 'node:assert/strict';
import express from 'express';
import { pool } from '../src/db.js';
import router from '../src/routes/parcels.js';
const client = await pool.connect();
const originalQuery = pool.query;
let server;
try {
  await client.query('BEGIN');
  await client.query('CREATE TEMP TABLE parcels (LIKE public.parcels INCLUDING ALL) ON COMMIT DROP');
  const {rows:admins}=await client.query("SELECT id FROM users WHERE role='ADMIN' AND is_active=TRUE LIMIT 1");
  const {rows:residents}=await client.query("SELECT id FROM users WHERE role='RESIDENT' AND is_active=TRUE AND room_id IS NOT NULL LIMIT 1");
  assert.ok(admins.length && residents.length, 'Need an active admin and resident with a room');
  pool.query = (...args) => client.query(...args);
  const app=express(); app.use(express.json());
  app.use((req,res,next)=>{req.session={userId:req.headers['x-test-role']==='resident'?residents[0].id:req.headers['x-test-role']==='anonymous'?undefined:admins[0].id};next();});
  app.use('/parcels',router);
  app.use((error,req,res,next)=>res.status(500).json({message:error.message}));
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const url=`http://127.0.0.1:${server.address().port}/parcels`;
  async function call(path='',method='GET',body,role='admin'){
    await client.query('SAVEPOINT request_check');
    const r=await fetch(url+path,{method,headers:{'Content-Type':'application/json','x-test-role':role},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000)});
    const result={status:r.status,data:await r.json()};
    if (!r.ok) await client.query('ROLLBACK TO SAVEPOINT request_check');
    await client.query('RELEASE SAVEPOINT request_check');
    return result;
  }
  assert.equal((await call('','GET',undefined,'anonymous')).status,401);
  assert.equal((await call('','GET',undefined,'resident')).status,403);
  assert.deepEqual((await call()).data.parcels,[]);
  const body={tracking_number:'FLOW-ONE',courier:'Test courier',recipient_id:residents[0].id,note:'original'};
  assert.equal((await call('','POST',{...body,tracking_number:' '})).status,400);
  assert.equal((await call('','POST',body,'resident')).status,403);
  const first=await call('','POST',body);assert.equal(first.status,201);const id=first.data.parcel.id;
  assert.equal((await call('','POST',body)).status,409);
  const second=await call('','POST',{...body,tracking_number:'FLOW-TWO'});assert.equal(second.status,201);
  assert.equal((await call(`/${id}`,'PATCH',{tracking_number:'FLOW-TWO'})).status,409);
  assert.equal((await call(`/${id}`,'PATCH',{tracking_number:'FLOW-EDITED',courier:'Updated courier',note:'updated'})).status,200);
  let detail=(await call(`/${id}`)).data.parcel;
  assert.equal(detail.note,'updated');assert.equal(detail.status,'WAITING');assert.ok(detail.recipient_name&&detail.received_by_name&&detail.room_number_at_receipt);
  const room=detail.room_number_at_receipt;
  const pickup=await call(`/${id}/pickup`,'PATCH');assert.equal(pickup.status,200);
  assert.equal((await call(`/${id}/pickup`,'PATCH')).status,409);
  assert.equal((await call(`/${id}`,'PATCH',{note:'blocked'})).status,409);
  detail=(await call(`/${id}`)).data.parcel;
  assert.equal(detail.status,'PICKED_UP');assert.equal(detail.note,'updated');assert.equal(detail.room_number_at_receipt,room);assert.ok(detail.picked_up_at&&detail.picked_up_by_name);
  assert.equal((await call('?status=WAITING')).data.parcels.length,1);
  assert.equal((await call('?status=PICKED_UP')).data.parcels.length,1);
  assert.equal((await call('/2147483647')).status,404);
  console.log('PASS: auth, empty list, create, required fields, duplicates, detail, edit, pickup, repeated pickup blocked, collected edit blocked, filters, missing parcel.');
} finally {
  if(server) await new Promise(resolve=>server.close(resolve));
  pool.query=originalQuery;
  await client.query('ROLLBACK'); client.release(); await pool.end();
  console.log('Temporary parcel data rolled back. Existing parcels unchanged.');
}
