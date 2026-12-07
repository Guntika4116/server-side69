import { newestFirst, filterParcels } from './admin-data.js';
const $ = id => document.getElementById(id);
const kind = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const id = Number(params.get('id'));
const detailURL = id => `/parcel-detail.html?id=${id}`;
let authorized = false, busy = false, loading = false, parcel = null, residents = [], parcels = [], page = 0;
const size = 15;
const time = value => value ? new Intl.DateTimeFormat('th-TH', {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(new Date(value)) : '—';
function msg(id, text) { $(id).textContent = text; $(id).hidden = !text; }
function lock(text) {
  authorized = false; $('page').hidden = true;
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  $('access').replaceChildren(document.createTextNode(text), document.createElement('br'));
  const a = document.createElement('a'); a.href='/'; a.textContent='กลับหน้าเข้าสู่ระบบ'; $('access').append(a); $('access').hidden=false;
}
async function api(path, method='GET', body) {
  let response;
  try { response=await fetch('/api/v1'+path,{method,credentials:'same-origin',headers:body ? {'Content-Type':'application/json'}:{},body:body ? JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)}); }
  catch { throw new Error(method==='GET' ? 'เชื่อมต่อไม่ได้ กรุณาลองโหลดใหม่' : 'ยังยืนยันผลไม่ได้ กรุณาตรวจรายการหรือโหลดข้อมูลใหม่ก่อนลองซ้ำ'); }
  let data; try { data=await response.json(); } catch { throw new Error('ระบบตอบกลับไม่ถูกต้อง กรุณาลองใหม่'); }
  if (!response.ok) {
    if ([401,403].includes(response.status)) lock(response.status===401?'กรุณาเข้าสู่ระบบอีกครั้ง':'หน้านี้สำหรับเจ้าหน้าที่เท่านั้น');
    const error=new Error(response.status>=500?'ระบบขัดข้อง กรุณาลองใหม่':data.message); error.status=response.status; throw error;
  }
  return data;
}
function showStatus(element, status) { element.className=status==='WAITING'?'badge':'badge done'; element.textContent=status==='WAITING'?'◷ รอรับ':'✓ รับแล้ว'; }
function renderList() {
  const list=filterParcels(parcels,$('filter').value,$('search').value);
  page=Math.max(0,Math.min(page,Math.ceil(list.length/size)-1)); $('rows').replaceChildren();
  for (const p of list.slice(page*size,(page+1)*size)) {
    const tr=document.createElement('tr');
    for (const value of [p.tracking_number,p.recipient_name,p.room_number_at_receipt]) { const td=document.createElement('td'); td.textContent=value; tr.append(td); }
    const small=document.createElement('small'); small.textContent=p.courier; tr.firstChild.append(small);
    const td=document.createElement('td'), badge=document.createElement('span'); showStatus(badge,p.status); td.append(badge); tr.append(td);
    const linkCell=document.createElement('td'), a=document.createElement('a'); a.href=detailURL(p.id); a.textContent='เปิดดู →'; linkCell.append(a); tr.append(linkCell); $('rows').append(tr);
  }
  $('empty').hidden=list.length>0; $('count').textContent=list.length?`${page*size+1}–${Math.min((page+1)*size,list.length)} จาก ${list.length} รายการ`:'0 รายการ';
  $('prev').disabled=page===0; $('next').disabled=(page+1)*size>=list.length;
}
function renderResidents() {
  const selected=$('recipient').value, term=$('resident-search').value.trim().toLocaleLowerCase('th');
  const found=residents.filter(r=>[r.full_name,r.email,r.room_number].some(x=>String(x??'').toLocaleLowerCase('th').includes(term)));
  $('recipient').replaceChildren(new Option('เลือกผู้พักอาศัย',''));
  for (const r of found) $('recipient').append(new Option(`${r.full_name} · ห้อง ${r.room_number}`,String(r.id)));
  if(found.some(r=>String(r.id)===selected)) $('recipient').value=selected;
  $('resident-count').textContent=found.length?`พบ ${found.length} คน`:'ไม่พบผู้พักอาศัยที่ใช้งานได้ ลองเปลี่ยนคำค้นหา';
  updateRoom();
}
function updateRoom() { const r=residents.find(r=>String(r.id)===$('recipient').value); $('room').textContent=r?`ผู้รับ: ${r.full_name} · ห้อง ${r.room_number}`:'ห้องพัก: ยังไม่ได้เลือกผู้รับ'; }
function renderDetail() {
  $('detail').hidden=false; showStatus($('status'),parcel.status); $('tracking').textContent=parcel.tracking_number; $('courier').textContent=parcel.courier;
  const values={'recipient-name':parcel.recipient_name,'room-number':parcel.room_number_at_receipt,'received-at':time(parcel.received_at),'received-by':parcel.received_by_name,'picked-at':time(parcel.picked_up_at),'picked-by':parcel.picked_up_by_name??'—','note':parcel.note||'ไม่มีหมายเหตุ'};
  for(const [key,value] of Object.entries(values)) $(key).textContent=value;
  const waiting=parcel.status==='WAITING'; $('actions').hidden=!waiting; $('closed-note').hidden=waiting; $('edit-link').href=`/parcel-edit.html?id=${id}`;
  $('detail-icon').src=waiting?'/img/icon-parcel-waiting.png':'/img/icon-parcel-collected.png';
}
async function load() {
  if(loading||busy||!authorized)return;
  loading=true; $('reload').disabled=true; $('content').hidden=true; $('loading').hidden=false; msg('error','');
  if($('save')) $('save').disabled=true;
  try {
    if(kind==='parcels') { parcels=newestFirst((await api('/parcels')).parcels); renderList(); }
    else if(kind==='parcel-new') { residents=(await api('/residents')).residents.filter(r=>r.is_active&&r.room_id); renderResidents(); $('fields').disabled=false; $('save').disabled=residents.length===0; }
    else {
      if(!Number.isInteger(id)||id<1||id>2147483647)throw new Error('รหัสพัสดุไม่ถูกต้อง');
      parcel=(await api(`/parcels/${id}`)).parcel;
      if(kind==='parcel-detail')renderDetail();
      else {
        $('cancel-edit').href=detailURL(id); $('edit-context').textContent=`${parcel.recipient_name} · ห้อง ณ วันที่รับเข้า ${parcel.room_number_at_receipt}`;
        for(const key of ['tracking_number','courier','note']) $('parcel-form').elements[key].value=parcel[key]??'';
        $('fields').disabled=parcel.status!=='WAITING'; $('save').disabled=parcel.status!=='WAITING';
        msg('form-error',parcel.status==='WAITING'?'':'พัสดุนี้รับแล้ว ไม่สามารถแก้ไขได้');
      }
    }
    if(authorized)$('content').hidden=false;
  } catch(error) { msg('error',error.message); }
  finally { loading=false; $('reload').disabled=false; $('loading').hidden=true; }
}
async function save(event) {
  event.preventDefault(); if(busy||!authorized)return;
  if(kind==='parcel-edit'&&parcel?.status!=='WAITING')return;
  const body=Object.fromEntries(new FormData($('parcel-form')));
  body.tracking_number=body.tracking_number.trim(); body.courier=body.courier.trim();
  if(!body.tracking_number||!body.courier){msg('form-error','กรุณากรอกเลขพัสดุและบริษัทขนส่ง');return;}
  if(kind==='parcel-new'){body.recipient_id=Number($('recipient').value);if(!residents.some(r=>r.id===body.recipient_id)){msg('form-error','กรุณาเลือกผู้พักอาศัย');return;}}
  busy=true; $('save').disabled=true; $('fields').disabled=true; $('reload').disabled=true; msg('form-error',''); $('save').textContent='กำลังบันทึก…';
  let succeeded=false, conflict=false;
  try {
    const result=await api(kind==='parcel-new'?'/parcels':`/parcels/${id}`,kind==='parcel-new'?'POST':'PATCH',body);
    succeeded=true; const url=detailURL(result.parcel.id);
    try { sessionStorage.setItem('parcel-flash',JSON.stringify({id:result.parcel.id,text:kind==='parcel-new'?'บันทึกพัสดุเข้าสำเร็จแล้ว ♡':'แก้ไขพัสดุสำเร็จแล้ว ♡'})); } catch {}
    location.assign(url);
  } catch(error) { msg('form-error',error.message); conflict=kind==='parcel-edit'&&error.status===409; }
  finally {
    busy=false; $('reload').disabled=false;
    if(!succeeded){$('fields').disabled=false;$('save').disabled=false;$('save').textContent=kind==='parcel-new'?'บันทึกพัสดุเข้า →':'บันทึกการแก้ไข →';}
    if(conflict){
      // Check current status without replacing the user's draft on a duplicate-number error.
      try{parcel=(await api(`/parcels/${id}`)).parcel;if(parcel.status!=='WAITING'){$('fields').disabled=true;$('save').disabled=true;msg('form-error','พัสดุนี้รับแล้ว ไม่สามารถแก้ไขได้');}}
      catch{ $('fields').disabled=true;$('save').disabled=true;msg('error','ตรวจสถานะล่าสุดไม่สำเร็จ กรุณาโหลดข้อมูลใหม่ก่อนแก้ไข'); }
    }
  }
}
if(kind==='parcels') {
  $('filter').value=['WAITING','PICKED_UP'].includes(params.get('status'))?params.get('status'):'';
  for(const key of ['search','filter']) $(key).addEventListener(key==='search'?'input':'change',()=>{page=0;renderList();});
  $('prev').onclick=()=>{page--;renderList();};$('next').onclick=()=>{page++;renderList();};
}
if(kind==='parcel-new'){$('resident-search').oninput=renderResidents;$('recipient').onchange=updateRoom;}
if($('parcel-form'))$('parcel-form').addEventListener('submit',save);
if(kind==='parcel-detail') {
  $('pickup').onclick=()=>{if(parcel?.status!=='WAITING'||busy)return;msg('pickup-error','');$('confirm-info').textContent=`${parcel.tracking_number}\nผู้รับ ${parcel.recipient_name} · ห้อง ${parcel.room_number_at_receipt}`;$('pickup-dialog').showModal();};
  $('cancel-pickup').onclick=()=>{if(!busy)$('pickup-dialog').close();};
  $('pickup-dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  $('confirm-pickup').onclick=async()=>{
    if(busy||parcel?.status!=='WAITING')return;
    busy=true;$('confirm-pickup').disabled=true;$('cancel-pickup').disabled=true;$('pickup').disabled=true;$('reload').disabled=true;
    let result='', failed=false;
    try {await api(`/parcels/${id}/pickup`,'PATCH');result='ยืนยันรับออกสำเร็จแล้ว ♡';}
    catch(error){result=error.message;failed=true;}
    finally {
      busy=false;$('pickup-dialog').close();$('confirm-pickup').disabled=false;$('cancel-pickup').disabled=false;
      msg('notice','');await load();msg(failed?'error':'notice',result);$('pickup').disabled=false;
    }
  };
}
$('reload').onclick=load;
$('logout').onclick=async()=>{if(busy)return;$('logout').disabled=true;try{await api('/auth/logout','POST',{});location.replace('/');}catch(error){msg('error',error.message);$('logout').disabled=false;}};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
async function init(){
  try{const {user}=await api('/auth/me');$('logout').disabled=false;if(user.role!=='ADMIN'){lock('หน้านี้สำหรับเจ้าหน้าที่เท่านั้น');return;}authorized=true;$('access').hidden=true;$('page').hidden=false;
    try{const flash=JSON.parse(sessionStorage.getItem('parcel-flash'));if(kind==='parcel-detail'&&flash?.id===id){msg('notice',flash.text);sessionStorage.removeItem('parcel-flash');}}catch{}
    await load();
  }catch(error){lock(error.message);const retry=document.createElement('button');retry.className='secondary';retry.textContent='ลองอีกครั้ง';retry.onclick=()=>location.reload();$('access').append(retry);}
}
init();
