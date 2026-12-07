import { renderView } from './render-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {filterResidents,filterRooms,residentError,roomError} from '../public/staff-data.js';
const code=fs.readFileSync(new URL('../public/staff-pages.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/,'');
const sample={id:2,full_name:'Test resident',email:'resident@test.com',room_id:1,room_number:'203',is_active:true};
const room={id:1,room_number:'203',floor:2};
async function harness(kind,handler){
 const elements=new Map();
 class E{
  constructor(){this.value='';this.type='password';this.children=[];this.handlers={};this.disabled=false;this.hidden=false;this.open=false;this.attrs={};}
  addEventListener(name,fn){this.handlers[name]=fn;} append(...items){this.children.push(...items);} replaceChildren(...items){this.children=items;} setAttribute(k,v){this.attrs[k]=v;} reset(){} showModal(){this.open=true;}close(){this.open=false;}
 }
 function el(id){return elements.get(id)??null;}
 const html=await renderView(kind);for(const [,id]of html.matchAll(/id="([^"]+)"/g))elements.set(id,new E());
 const calls=[],storage=new Map(),location={search:kind==='resident-edit'?'?id=2':'',assign(x){this.destination=x},replace(x){this.destination=x},reload(){}};
 vm.runInNewContext(code,{filterResidents,filterRooms,residentError,roomError,URLSearchParams,AbortSignal,TextEncoder,location,window:{addEventListener(){}},
  document:{body:{dataset:{page:kind}},getElementById:el,createElement:()=>new E(),createTextNode:t=>t,querySelectorAll:()=>[...elements.values()].filter(e=>e.open)},
  Option:class{constructor(text,value){this.textContent=text;this.value=value;}},
  sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  fetch:async(url,opts)=>{calls.push({url,opts});const r=url.endsWith('/auth/me')?{status:200,data:{user:{role:'ADMIN'}}}:await handler(url,opts);return {ok:r.status<400,status:r.status,json:async()=>r.data};}
 });
 await new Promise(resolve=>setImmediate(resolve));return {el,calls,location};
}
const submit={preventDefault(){}};
test('validation matches backend boundaries, including UTF-8 passwords',()=>{
 const body={full_name:'Name',email:'test@example.test',room_id:1,password:'a'.repeat(12)};
 assert.equal(residentError(body,true),'');assert.notEqual(residentError({...body,password:'a'.repeat(11)},true),'');
 assert.equal(residentError({...body,password:'ก'.repeat(24)},true),'');assert.notEqual(residentError({...body,password:'ก'.repeat(25)},true),'');
 assert.notEqual(residentError({...body,email:'not-an-email'},true),'');assert.notEqual(roomError({room_number:'',floor:1}),'');assert.notEqual(roomError({room_number:'1',floor:1.5}),'');
 assert.equal(filterResidents([sample],'203').length,1);assert.equal(filterResidents([sample],'RESIDENT@TEST.COM').length,1);assert.equal(filterResidents([sample],'Test resident').length,1);assert.equal(filterRooms([room],'2').length,1);
});
test('no rooms prevents creating a resident and offers room management',async()=>{
 const h=await harness('resident-new',async()=>({status:200,data:{rooms:[]}}));
 assert.equal(h.el('save').disabled,true);assert.equal(h.el('room-hint').children[0].href,'/rooms.html');
});
test('new resident reports duplicate email, then clears password and redirects on success',async()=>{
 let duplicate=true;
 const h=await harness('resident-new',async(url,opts)=>opts.method==='POST'?duplicate?{status:409,data:{message:'อีเมลนี้มีบัญชีอยู่แล้ว'}}:{status:201,data:{resident:sample}}:{status:200,data:{rooms:[room]}});
 h.el('name').value='Test';h.el('email').value='test@example.test';h.el('password').value='test-password';h.el('room').value='1';
 await h.el('resident-form').handlers.submit(submit);assert.match(h.el('form-error').textContent,/บัญชีอยู่แล้ว/);assert.equal(h.el('save').disabled,false);
 duplicate=false;await h.el('resident-form').handlers.submit(submit);assert.equal(h.el('password').value,'');assert.equal(h.location.destination,'/residents.html');
});
test('deactivation requires confirmation; cancellation sends nothing; confirmed payload is captured',async()=>{
 const h=await harness('resident-edit',async(url,opts)=>opts.method==='PATCH'?{status:200,data:{resident:{...sample,is_active:false}}}:url.endsWith('/rooms')?{status:200,data:{rooms:[room]}}:{status:200,data:{residents:[sample]}});
 h.el('active').checked=false;await h.el('resident-form').handlers.submit(submit);
 assert.equal(h.el('confirm-dialog').open,true);assert.equal(h.calls.filter(c=>c.opts.method==='PATCH').length,0);
 h.el('cancel-confirm').onclick();assert.equal(h.el('fields').disabled,false);assert.equal(h.el('confirm-dialog').open,false);
 await h.el('resident-form').handlers.submit(submit);await h.el('confirm-action').onclick();
 const writes=h.calls.filter(c=>c.opts.method==='PATCH');assert.equal(writes.length,1);assert.equal(JSON.parse(writes[0].opts.body).is_active,false);
});
test('ordinary resident edits do not overwrite unchanged account status',async()=>{
 const h=await harness('resident-edit',async(url,opts)=>opts.method==='PATCH'?{status:200,data:{resident:sample}}:url.endsWith('/rooms')?{status:200,data:{rooms:[room]}}:{status:200,data:{residents:[sample]}});
 h.el('name').value='Changed';await h.el('resident-form').handlers.submit(submit);
 assert.equal('is_active' in JSON.parse(h.calls.find(c=>c.opts.method==='PATCH').opts.body),false);
});
test('room deletion shows reference conflict, allows cancel, handles 204 and refreshes',async()=>{
 let blocked=true,deleted=false;
 const h=await harness('rooms',async(url,opts)=>opts.method==='DELETE'?blocked?{status:409,data:{message:'มีผู้ใช้หรือพัสดุอ้างอิงอยู่'}}:(deleted=true,{status:204}):{status:200,data:{rooms:deleted?[]:[room]}});
 const deleteButton=h.el('rows').children[0].children[2].children[0].children[1];deleteButton.onclick();
 assert.equal(h.calls.filter(c=>c.opts.method==='DELETE').length,0);
 await h.el('confirm-action').onclick();assert.match(h.el('confirm-error').textContent,/อ้างอิง/);assert.equal(h.el('confirm-dialog').open,true);
 h.el('cancel-confirm').onclick();deleteButton.onclick();blocked=false;await h.el('confirm-action').onclick();
 assert.equal(h.el('confirm-dialog').open,false);assert.equal(h.el('rows').children.length,0);assert.equal(h.el('empty').hidden,false);
});
test('duplicate room stays editable and successful save closes dialog',async()=>{
 let duplicate=true;
 const h=await harness('rooms',async(url,opts)=>opts.method==='POST'?duplicate?{status:409,data:{message:'เลขห้องนี้มีอยู่แล้ว'}}:{status:201,data:{room}}:{status:200,data:{rooms:[]}});
 h.el('add-room').onclick();h.el('room-number').value='203';h.el('floor').value='2';
 await h.el('room-form').handlers.submit(submit);assert.equal(h.el('room-dialog').open,true);assert.equal(h.el('room-fields').disabled,false);assert.match(h.el('room-error').textContent,/มีอยู่แล้ว/);
 duplicate=false;await h.el('room-form').handlers.submit(submit);assert.equal(h.el('room-dialog').open,false);
});
