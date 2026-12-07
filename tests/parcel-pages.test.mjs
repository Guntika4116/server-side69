import { renderView } from './render-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {newestFirst,filterParcels} from '../public/admin-data.js';
const code=fs.readFileSync(new URL('../public/parcel-pages.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/,'');
const sample={id:1,tracking_number:'TEST',courier:'Flash',recipient_name:'Resident',room_number_at_receipt:'203',status:'WAITING',received_at:'2026-11-15T00:00:00Z',received_by_name:'Staff',note:'note'};
async function harness(kind, handler){
 const elements=new Map();
 function el(id){if(!elements.has(id))elements.set(id,new E());return elements.get(id);}
 class E{
  constructor(){this.value='';this.children=[];this.handlers={};this.disabled=false;this.hidden=false;this.dataset={};this.open=false;}
  addEventListener(name,fn){this.handlers[name]=fn;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;if(this===elements.get('recipient'))this.value='';}
  get firstChild(){return this.children[0];}
  showModal(){this.open=true;} close(){this.open=false;}
 }
 const html=await renderView(kind);
 for(const [,id] of html.matchAll(/id="([^"]+)"/g))el(id);
 const fields={tracking_number:el('tracking-input'),courier:el('courier-input'),note:el('note-input')};el('parcel-form').elements=fields;
 const location={search:kind.includes('detail')||kind.includes('edit')?'?id=1':'',assign(url){this.destination=url},replace(url){this.destination=url},reload(){}};
 const calls=[];const storage=new Map();
 const context={newestFirst,filterParcels,Intl,URLSearchParams,AbortSignal,console,location,
  sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},
  window:{addEventListener(){}},document:{body:{dataset:{page:kind}},getElementById:el,createElement:()=>new E(),createTextNode:t=>t,querySelectorAll:()=>[...elements.values()].filter(x=>x.open)},
  Option:class {constructor(text,value){this.textContent=text;this.value=value;}},
  FormData:class {constructor(){return new Map(Object.entries(fields).map(([k,v])=>[k,v.value]));}},
  fetch:async(url,opts)=>{calls.push({url,opts});const reply=url.endsWith('/auth/me')?{status:200,data:{user:{role:'ADMIN'}}}:await handler(url,opts);return {ok:reply.status<400,status:reply.status,json:async()=>reply.data};}
 };
 vm.runInNewContext(code,context);
 await new Promise(resolve=>setImmediate(resolve));
 return {el,calls,location,fields};
}
test('list shows empty message and status-filtered details links',async()=>{
 const h=await harness('parcels',async()=>({status:200,data:{parcels:[sample]}}));
 assert.equal(h.el('rows').children.length,1);
 assert.equal(h.el('rows').children[0].children[4].children[0].href,'/parcel-detail.html?id=1');
 h.el('filter').value='PICKED_UP';h.el('filter').handlers.change();
 assert.equal(h.el('rows').children.length,0);assert.equal(h.el('empty').hidden,false);
});
test('create searches residents, validates whitespace, handles duplicate and opens saved parcel',async()=>{
 let duplicate=true;
 const h=await harness('parcel-new',async(url,opts)=>url.endsWith('/residents')?{status:200,data:{residents:[{id:2,full_name:'Resident',email:'r@test',room_id:1,room_number:'203',is_active:true}]}}:duplicate?{status:409,data:{message:'เลขพัสดุนี้ถูกบันทึกแล้ว'}}:{status:201,data:{parcel:{id:3}}});
 h.el('resident-search').value='203';h.el('resident-search').oninput();assert.equal(h.el('recipient').children.length,2);
 h.el('recipient').value='2';h.el('recipient').onchange();assert.match(h.el('room').textContent,/203/);
 const submit=()=>h.el('parcel-form').handlers.submit({preventDefault(){}});
 h.fields.tracking_number.value=' ';h.fields.courier.value='Flash';h.fields.note.value='';await submit();assert.equal(h.calls.filter(c=>c.opts.method==='POST').length,0);
 h.fields.tracking_number.value='TEST';await submit();assert.match(h.el('form-error').textContent,/ถูกบันทึกแล้ว/);assert.equal(h.el('save').disabled,false);
 duplicate=false;await submit();assert.equal(h.location.destination,'/parcel-detail.html?id=3');
});
test('edit loads original values and blocks collected parcels',async()=>{
 const h=await harness('parcel-edit',async()=>({status:200,data:{parcel:{...sample,status:'PICKED_UP'}}}));
 assert.equal(h.fields.tracking_number.value,'TEST');assert.equal(h.el('fields').disabled,true);assert.equal(h.el('save').disabled,true);
 await h.el('parcel-form').handlers.submit({preventDefault(){}});assert.equal(h.calls.filter(c=>c.opts.method==='PATCH').length,0);
});
test('duplicate edit keeps draft; concurrent collection disables further edits',async()=>{
 let collected=false;
 const h=await harness('parcel-edit',async(url,opts)=>opts.method==='PATCH'?{status:409,data:{message:'conflict'}}:{status:200,data:{parcel:{...sample,status:collected?'PICKED_UP':'WAITING'}}});
 h.fields.tracking_number.value='DRAFT';await h.el('parcel-form').handlers.submit({preventDefault(){}});assert.equal(h.fields.tracking_number.value,'DRAFT');assert.equal(h.el('save').disabled,false);
 collected=true;await h.el('parcel-form').handlers.submit({preventDefault(){}});assert.equal(h.el('save').disabled,true);
});
test('pickup confirmation sends once and hides actions after collection',async()=>{
 let collected=false,resolvePickup;
 const h=await harness('parcel-detail',async(url,opts)=>opts.method==='PATCH'?new Promise(resolve=>{resolvePickup=()=>{collected=true;resolve({status:200,data:{}})}}):{status:200,data:{parcel:{...sample,status:collected?'PICKED_UP':'WAITING',picked_up_at:collected?'2026-11-15T01:00:00Z':null,picked_up_by_name:collected?'Staff':null}}});
 h.el('pickup').onclick();assert.equal(h.el('pickup-dialog').open,true);
 const pending=h.el('confirm-pickup').onclick();await h.el('confirm-pickup').onclick();
 assert.equal(h.calls.filter(c=>c.opts.method==='PATCH').length,1);resolvePickup();await pending;
 assert.equal(h.el('actions').hidden,true);assert.equal(h.el('closed-note').hidden,false);assert.equal(h.el('pickup-dialog').open,false);
});
