const $=id=>document.getElementById(id);
const kind=document.body.dataset.page;
let busy=false, generation=0, parcels=[], page=0;
const size=15;
const time=value=>value?new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(new Date(value)):'—';
function message(text){$('error').textContent=text;$('error').hidden=!text;}
function lock(text){generation++;$('page').hidden=true;$('content').hidden=true;parcels=[];$('access').replaceChildren(document.createTextNode(text),document.createElement('br'));const a=document.createElement('a');a.href='/';a.textContent='กลับหน้าเข้าสู่ระบบ';$('access').append(a);$('access').hidden=false;}
async function api(path,method='GET'){
 let r;try{r=await fetch('/api/v1'+path,{method,credentials:'same-origin',signal:AbortSignal.timeout(15000)});}catch{throw new Error('เชื่อมต่อไม่ได้ กรุณาลองใหม่');}
 let data;try{data=await r.json();}catch{throw new Error('ระบบตอบกลับไม่ถูกต้อง');}
 if(!r.ok){if(r.status===401||r.status===403)lock('กรุณาเข้าสู่ระบบด้วยบัญชีผู้พักอาศัย');throw new Error(r.status>=500?'ระบบขัดข้อง กรุณาลองใหม่':data.message);}
 return data;
}
function badge(el,status){el.className=status==='WAITING'?'badge':'badge done';el.textContent=status==='WAITING'?'◷ รอรับ':'✓ รับแล้ว';}
function details(entries){$('details').replaceChildren();for(const [label,value]of entries){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value??'—';div.append(dt,dd);$('details').append(div);}}
function render(){const filtered=parcels.filter(p=>!$('filter').value||p.status===$('filter').value);page=Math.max(0,Math.min(page,Math.ceil(filtered.length/size)-1));$('rows').replaceChildren();for(const p of filtered.slice(page*size,(page+1)*size)){const tr=document.createElement('tr');for(const text of [p.tracking_number,p.courier,time(p.received_at)]){const td=document.createElement('td');td.textContent=text;tr.append(td);}const td=document.createElement('td'),span=document.createElement('span');badge(span,p.status);td.append(span);tr.append(td);const linkCell=document.createElement('td'),a=document.createElement('a');a.href=`/my-parcel.html?id=${p.id}`;a.textContent='เปิดดู →';linkCell.append(a);tr.append(linkCell);$('rows').append(tr);}$('empty').hidden=filtered.length>0;$('count').textContent=`${filtered.length} รายการ${filtered.length?' · หน้า '+(page+1):''}`;$('prev').disabled=page===0;$('next').disabled=(page+1)*size>=filtered.length;}
async function load(){if(busy)return;busy=true;const run=++generation;$('reload').disabled=true;$('content').hidden=true;$('loading').hidden=false;message('');try{
 const {user}=await api('/auth/me');if(run!==generation)return;
 if(user.role!=='RESIDENT'){lock('หน้านี้สำหรับผู้พักอาศัยเท่านั้น');return;}
 $('access').hidden=true;$('page').hidden=false;$('logout').disabled=false;
 if(kind==='my-account')details([['ชื่อ',user.full_name],['อีเมล',user.email],['ห้องพักปัจจุบัน',user.room_number],['ชั้น',user.floor]]);
 else if(kind==='my-parcels'){const data=await api('/parcels/me');if(run!==generation)return;parcels=data.parcels;render();}
 else {const id=Number(new URLSearchParams(location.search).get('id'));if(!Number.isInteger(id)||id<1||id>2147483647)throw new Error('รหัสพัสดุไม่ถูกต้อง');const {parcel:p}=await api(`/parcels/${id}`);if(run!==generation)return;$('tracking').textContent=p.tracking_number;badge($('status'),p.status);details([['บริษัทขนส่ง',p.courier],['ผู้รับ',p.recipient_name],['ห้อง ณ วันที่รับเข้า',p.room_number_at_receipt],['วันเวลารับเข้า',time(p.received_at)],['วันเวลารับออก',time(p.picked_up_at)],['หมายเหตุ',p.note||'ไม่มีหมายเหตุ']]);}
 if(run===generation)$('content').hidden=false;
 }catch(error){if(run===generation){if($('page').hidden){$('access').hidden=true;$('page').hidden=false;}message(error.message);}}finally{busy=false;$('reload').disabled=false;$('loading').hidden=true;}}
async function logout(){generation++;$('logout').disabled=true;if($('account-logout'))$('account-logout').disabled=true;try{await api('/auth/logout','POST');lock('ออกจากระบบแล้ว');location.replace('/');}catch(error){message(error.message);$('logout').disabled=false;if($('account-logout'))$('account-logout').disabled=false;}}
$('logout').onclick=logout;if($('account-logout'))$('account-logout').onclick=logout;
$('reload').onclick=load;
if(kind==='my-parcels'){$('filter').onchange=()=>{page=0;render();};$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
load();
