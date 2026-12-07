// node --env-file=.env tests/staff-flow.mjs
// Use original schemas in transaction-local temporary tables, never production records.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import express from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';
import residentsRouter from '../src/routes/residents.js';
import roomsRouter from '../src/routes/rooms.js';
import parcelsRouter from '../src/routes/parcels.js';
import authRouter from '../src/routes/auth.js';
const client=await pool.connect(), originalQuery=pool.query;
let server;
try {
  await client.query('BEGIN');
  for (const file of ['001_create_rooms.sql','002_create_users.sql','003_create_parcels.sql']) {
    const sql=await fs.readFile(new URL('../sql/'+file,import.meta.url),'utf8');
    await client.query(sql.replace(/CREATE TABLE /g,'CREATE TEMP TABLE '));
  }
  const admin=(await client.query("INSERT INTO users(full_name,email,password_hash,role) VALUES('Test staff','staff@example.test','test-hash','ADMIN') RETURNING id")).rows[0];
  pool.query=(...args)=>client.query(...args);
  const app=express();app.use(express.json());
  app.use((req,res,next)=>{req.session={userId:req.headers['x-test-user']==='anonymous'?undefined:Number(req.headers['x-test-user']||admin.id)};next();});
  app.use('/auth',authRouter);app.use('/residents',residentsRouter);app.use('/rooms',roomsRouter);app.use('/parcels',parcelsRouter);
  app.use((err,req,res,next)=>res.status(500).json({message:err.message}));
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  async function call(path,method='GET',body,user=admin.id){
    await client.query('SAVEPOINT request_check');
    const r=await fetch(`http://127.0.0.1:${server.address().port}${path}`,{method,headers:{'Content-Type':'application/json','x-test-user':String(user)},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
    const result={status:r.status,data:r.status===204?null:await r.json()};
    if(!r.ok)await client.query('ROLLBACK TO SAVEPOINT request_check');
    await client.query('RELEASE SAVEPOINT request_check');return result;
  }
  assert.equal((await call('/rooms','GET',undefined,'anonymous')).status,401);
  assert.deepEqual((await call('/rooms')).data.rooms,[]);
  const a=await call('/rooms','POST',{room_number:'201',floor:2});assert.equal(a.status,201);const roomA=a.data.room.id;
  const b=await call('/rooms','POST',{room_number:'301',floor:3});assert.equal(b.status,201);const roomB=b.data.room.id;
  const c=await call('/rooms','POST',{room_number:'401',floor:4});assert.equal(c.status,201);const roomC=c.data.room.id;
  assert.equal((await call('/rooms','POST',{room_number:'201',floor:2})).status,409);
  assert.equal((await call('/rooms','POST',{room_number:' ',floor:0})).status,400);
  assert.equal((await call(`/rooms/${roomB}`,'PUT',{room_number:'201',floor:2})).status,409);
  assert.equal((await call(`/rooms/${roomB}`,'PUT',{room_number:'302',floor:3})).status,200);
  const body={full_name:'Test resident',email:'resident@example.test',password:'test-password-123',room_id:roomA};
  assert.equal((await call('/residents','POST',{...body,password:'short'})).status,400);
  assert.equal((await call('/residents','POST',{...body,password:'ก'.repeat(25)})).status,400);
  assert.equal((await call('/residents','POST',{...body,email:'invalid'})).status,400);
  const created=await call('/residents','POST',body);assert.equal(created.status,201);const resident=created.data.resident.id;
  const hash=(await client.query('SELECT password_hash FROM users WHERE id=$1',[resident])).rows[0].password_hash;assert.ok(await bcrypt.compare(body.password,hash));
  assert.equal((await call('/residents','POST',body)).status,409);
  assert.equal((await call('/residents','GET',undefined,resident)).status,403);
  assert.equal((await call('/rooms','GET',undefined,resident)).status,403);
  for(const term of ['Test resident','resident@example.test','201'])assert.equal((await call('/residents?search='+encodeURIComponent(term))).data.residents.length,1);
  assert.equal((await call(`/residents/${resident}`,'PATCH',{email:'staff@example.test'})).status,409);
  assert.equal((await call(`/rooms/${roomA}`,'DELETE')).status,409);
  // A parcel keeps its original room reference even after the resident moves.
  assert.equal((await call('/parcels','POST',{tracking_number:'TEMP-ROOM-REF',courier:'Test',recipient_id:resident})).status,201);
  const other=await call('/residents','POST',{...body,email:'other@example.test'});assert.equal(other.status,201);
  const own=await call('/parcels/me','GET',undefined,resident);assert.equal(own.status,200);assert.equal(own.data.parcels.length,1);
  const parcelId=own.data.parcels[0].id;
  assert.equal((await call(`/parcels/${parcelId}`,'GET',undefined,resident)).status,200);
  assert.equal((await call(`/parcels/${parcelId}`,'GET',undefined,other.data.resident.id)).status,404);
  assert.equal((await call('/parcels/me','GET',undefined,other.data.resident.id)).data.parcels.length,0);
  assert.equal((await call(`/parcels/${parcelId}`,'PATCH',{note:'blocked'},resident)).status,403);
  assert.equal((await call(`/parcels/${parcelId}/pickup`,'PATCH',undefined,resident)).status,403);
  const account=await call('/auth/me','GET',undefined,resident);assert.equal(account.status,200);assert.equal(account.data.user.room_number,'201');assert.equal(account.data.user.floor,2);
  console.log('PASS: resident own list/detail, other-owner URL 404, forbidden mutations, account room/floor.');
  assert.equal((await call(`/residents/${resident}`,'PATCH',{full_name:'Updated resident',email:'updated@example.test',room_id:roomB,is_active:false})).status,200);
  assert.equal((await call('/parcels/me','GET',undefined,resident)).status,401);
  assert.equal((await call(`/rooms/${roomA}`,'DELETE')).status,409);
  assert.equal((await call(`/residents/${resident}`,'PATCH',{is_active:true})).status,200);
  assert.equal((await call('/parcels/me','GET',undefined,resident)).status,200);
  assert.equal((await call(`/rooms/${roomC}`,'DELETE')).status,204);
  assert.equal((await call(`/rooms/${roomC}`,'DELETE')).status,404);
  console.log('PASS: resident create/edit/search, email/password validation and duplicates, account off/on enforcement, room create/edit/duplicates/delete, resident and parcel reference protection, role enforcement.');
} finally {
  if(server)await new Promise(resolve=>server.close(resolve));
  pool.query=originalQuery;await client.query('ROLLBACK');client.release();await pool.end();
  console.log('Temporary rooms, users and parcels rolled back; original data unchanged.');
}
