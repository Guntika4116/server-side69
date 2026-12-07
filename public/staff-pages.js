import { filterResidents, filterRooms, residentError, roomError } from './staff-data.js';
const $ = id => document.getElementById(id);
const kind = document.body.dataset.page;
const isNew = kind === 'resident-new';
const id = Number(new URLSearchParams(location.search).get('id'));
let authorized = false, loading = false, busy = false, rows = [], rooms = [], resident = null, page = 0;
let editingRoom = null, pending = null;
const pageSize = 15;
function message(key, text) { $(key).textContent = text; $(key).hidden = !text; }
function lock(text) {
  authorized = false; pending = null; rows = []; rooms = []; resident = null;
  $('page').hidden = true;
  if ($('password')) $('password').value = '';
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  $('access').replaceChildren(document.createTextNode(text), document.createElement('br'));
  const a = document.createElement('a'); a.href = '/'; a.textContent = 'กลับหน้าเข้าสู่ระบบ';
  $('access').append(a); $('access').hidden = false;
}
async function api(path, method = 'GET', body) {
  let response;
  try {
    response = await fetch('/api/v1' + path, { method, credentials:'same-origin',
      headers:body ? {'Content-Type':'application/json'} : {}, body:body ? JSON.stringify(body) : undefined, signal:AbortSignal.timeout(15000) });
  } catch { throw new Error(method === 'GET' ? 'เชื่อมต่อไม่ได้ กรุณาลองโหลดใหม่' : 'ยังยืนยันผลไม่ได้ กรุณาโหลดข้อมูลใหม่เพื่อตรวจสอบก่อนลองซ้ำ'); }
  if (response.status === 204) return null;
  let data; try { data = await response.json(); } catch { throw new Error('ระบบตอบกลับไม่ถูกต้อง กรุณาลองใหม่'); }
  if (!response.ok) {
    if ([401,403].includes(response.status)) lock(response.status === 401 ? 'กรุณาเข้าสู่ระบบอีกครั้ง' : 'หน้านี้สำหรับเจ้าหน้าที่เท่านั้น');
    throw new Error(response.status >= 500 ? 'ระบบขัดข้อง กรุณาลองใหม่' : data.message || 'ทำรายการไม่สำเร็จ');
  }
  return data;
}
function setBusy(value) {
  busy = value; $('reload').disabled = value; $('logout').disabled = value;
  for (const key of ['save','save-room','confirm-action','cancel-confirm','close-room','cancel-room','show-password']) if ($(key)) $(key).disabled = value;
  for (const key of ['fields','room-fields']) if ($(key)) $(key).disabled = value;
  if ($('save-room')) $('save-room').textContent = value ? 'กำลังบันทึก…' : 'บันทึกห้องพัก';
  if ($('save')) $('save').textContent = value ? 'กำลังบันทึก…' : isNew ? 'สร้างบัญชี →' : 'บันทึกการแก้ไข →';
}
function cell(row, text) { const td = document.createElement('td'); td.textContent = text; row.append(td); return td; }
function action(label, callback, danger = false) {
  const b = document.createElement('button'); b.className = danger ? 'secondary danger' : 'secondary'; b.textContent = label; b.onclick = callback; return b;
}
function renderList() {
  const filtered = kind === 'rooms' ? filterRooms(rows, $('search').value) : filterResidents(rows, $('search').value);
  page = Math.max(0, Math.min(page, Math.ceil(filtered.length / pageSize) - 1)); $('rows').replaceChildren();
  for (const item of filtered.slice(page * pageSize, (page + 1) * pageSize)) {
    const tr = document.createElement('tr');
    if (kind === 'residents') {
      cell(tr,item.full_name); cell(tr,item.email); cell(tr,item.room_number);
      const badge = document.createElement('span'); badge.className = item.is_active ? 'badge done' : 'badge inactive'; badge.textContent = item.is_active ? '✓ ใช้งาน' : 'ปิดบัญชี'; cell(tr,'').append(badge);
      const a = document.createElement('a'); a.className = 'secondary'; a.href = `/resident-edit.html?id=${item.id}`; a.textContent = 'แก้ไข →'; cell(tr,'').append(a);
    } else {
      cell(tr,item.room_number); cell(tr,item.floor);
      const actions = document.createElement('div'); actions.className = 'row-actions';
      actions.append(action('แก้ไข', () => openRoom(item)), action('ลบห้อง', () => openConfirm({type:'delete-room',room:item}), true)); cell(tr,'').append(actions);
    }
    $('rows').append(tr);
  }
  $('empty').hidden = filtered.length > 0;
  $('count').textContent = filtered.length ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, filtered.length)} จาก ${filtered.length} รายการ` : '0 รายการ';
  $('previous').disabled = page === 0; $('next').disabled = (page + 1) * pageSize >= filtered.length;
}
async function load() {
  if (!authorized || loading || busy) return;
  loading = true; $('reload').disabled = true; $('content').hidden = true; $('loading').hidden = false; message('error','');
  try {
    if (kind === 'rooms' || kind === 'residents') {
      const data = await api('/' + kind); if (!authorized) return;
      rows = data[kind]; renderList();
    } else {
      // The existing resident listing supplies the editable record; no password is returned.
      if (!isNew && (!Number.isInteger(id) || id < 1 || id > 2147483647)) throw new Error('รหัสผู้พักอาศัยไม่ถูกต้อง');
      const data = await api('/rooms'); if (!authorized) return; rooms = data.rooms;
      if (!isNew) { const data = await api('/residents'); if (!authorized) return; resident = data.residents.find(r => r.id === id); if (!resident) throw new Error('ไม่พบผู้พักอาศัย'); }
      $('room').replaceChildren(new Option(rooms.length ? 'เลือกห้องพัก' : 'ยังไม่มีห้องพัก',''));
      for (const room of rooms) $('room').append(new Option(`ห้อง ${room.room_number} · ชั้น ${room.floor}`, String(room.id)));
      $('room-hint').replaceChildren();
      if (!rooms.length) {
        $('room-hint').textContent = 'กรุณาเพิ่มห้องพักก่อนสร้างบัญชี';
        const a = document.createElement('a'); a.href = '/rooms.html'; a.textContent = 'ไปจัดการห้องพัก →'; $('room-hint').append(a);
      }
      if (!isNew) { $('name').value = resident.full_name; $('email').value = resident.email; $('room').value = String(resident.room_id); $('active').checked = resident.is_active; }
      $('fields').disabled = false; $('save').disabled = rooms.length === 0;
    }
    if (authorized) $('content').hidden = false;
  } catch (error) { message('error', error.message + ' กด “โหลดข้อมูลใหม่” เพื่อลองอีกครั้ง'); }
  finally { loading = false; $('reload').disabled = false; $('loading').hidden = true; }
}
function openConfirm(operation) {
  if (busy || !authorized) return;
  pending = operation; message('confirm-error','');
  if (operation.type === 'deactivate') {
    $('confirm-title').textContent = 'ยืนยันปิดบัญชีผู้พักอาศัย?';
    $('confirm-info').textContent = `${operation.body.full_name}\n${operation.body.email}\nผู้พักอาศัยจะไม่สามารถเข้าใช้งานได้ แต่ประวัติพัสดุยังคงอยู่`;
    $('fields').disabled = true; $('save').disabled = true;
  } else {
    $('confirm-title').textContent = 'ยืนยันลบห้องพัก?';
    $('confirm-info').textContent = `ห้อง ${operation.room.room_number} · ชั้น ${operation.room.floor}\nลบได้เฉพาะห้องที่ไม่มีผู้พักอาศัยหรือพัสดุอ้างอิงอยู่`;
  }
  $('confirm-dialog').showModal();
}
function cancelConfirm() {
  if (busy) return;
  pending = null; $('confirm-dialog').close();
  if ($('fields')) { $('fields').disabled = false; $('save').disabled = rooms.length === 0; }
}
function residentBody() {
  const data = {full_name:$('name').value.trim(), email:$('email').value.trim().toLowerCase(), room_id:Number($('room').value)};
  if (isNew) data.password = $('password').value;
  // Only send a status change when explicitly changed, preserving concurrent changes otherwise.
  else if ($('active').checked !== resident.is_active) data.is_active = $('active').checked;
  return data;
}
async function saveResident(body, fromConfirmation = false) {
  if (busy || !authorized) return;
  message('form-error',''); if (fromConfirmation) message('confirm-error',''); setBusy(true);
  let success = false;
  try {
    await api(isNew ? '/residents' : `/residents/${id}`, isNew ? 'POST' : 'PATCH', body);
    success = true;
    if ($('password')) $('password').value = '';
    const text = isNew ? 'สร้างบัญชีผู้พักอาศัยสำเร็จแล้ว ♡' : 'บันทึกข้อมูลผู้พักอาศัยสำเร็จแล้ว ♡';
    try { sessionStorage.setItem('resident-notice', text); } catch {}
    location.assign('/residents.html');
  } catch(error) { message(fromConfirmation ? 'confirm-error' : 'form-error', error.message); }
  finally {
    if (!success) {
      setBusy(false);
      if (fromConfirmation && authorized) { $('fields').disabled = true; $('save').disabled = true; }
    }
  }
}
function openRoom(room = null) {
  if (busy || !authorized) return;
  editingRoom = room; $('room-form').reset(); message('room-error','');
  $('room-title').textContent = room ? 'แก้ไขห้องพัก' : 'เพิ่มห้องพัก';
  if (room) { $('room-number').value = room.room_number; $('floor').value = room.floor; }
  $('room-dialog').showModal();
}
if ($('resident-form')) $('resident-form').addEventListener('submit', async event => {
  event.preventDefault(); if (busy || !authorized) return;
  const body = residentBody(); const error = residentError(body,isNew);
  if (error) { message('form-error',error); return; }
  if (!rooms.some(room => room.id === body.room_id)) { message('form-error','กรุณาเลือกห้องพักที่มีอยู่'); return; }
  if (body.is_active === false) openConfirm({type:'deactivate', body});
  else await saveResident(body);
});
if ($('show-password')) $('show-password').onclick = () => {
  const visible = $('password').type === 'password'; $('password').type = visible ? 'text' : 'password';
  $('show-password').textContent = visible ? 'ซ่อน' : 'แสดง'; $('show-password').setAttribute('aria-pressed',String(visible));
};
if ($('search')) {
  $('search').oninput = () => { page = 0; renderList(); };
  $('previous').onclick = () => { page--; renderList(); }; $('next').onclick = () => { page++; renderList(); };
}
if ($('confirm-dialog')) {
  $('cancel-confirm').onclick = cancelConfirm;
  $('confirm-dialog').addEventListener('cancel', event => { event.preventDefault(); cancelConfirm(); });
  $('confirm-action').onclick = async () => {
    if (!pending || busy || !authorized) return;
    if (pending.type === 'deactivate') { await saveResident(pending.body,true); return; }
    const room = pending.room; setBusy(true); message('confirm-error','');
    let deleted = false;
    try { await api(`/rooms/${room.id}`, 'DELETE'); deleted = true; $('confirm-dialog').close(); pending = null; message('notice',`ลบห้อง ${room.room_number} สำเร็จแล้ว`); }
    catch(error) { message('confirm-error',error.message); }
    finally { setBusy(false); }
    if (deleted) await load();
  };
}
if (kind === 'rooms') {
  $('add-room').onclick = () => openRoom();
  for (const key of ['close-room','cancel-room']) $(key).onclick = () => { if (!busy) $('room-dialog').close(); };
  $('room-dialog').addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  $('room-form').addEventListener('submit', async event => {
    event.preventDefault(); if (busy || !authorized) return;
    const body = {room_number:$('room-number').value.trim(), floor:Number($('floor').value)};
    const error = roomError(body); if (error) { message('room-error',error); return; }
    setBusy(true); message('room-error',''); let saved = false;
    try { await api(editingRoom ? `/rooms/${editingRoom.id}` : '/rooms', editingRoom ? 'PUT' : 'POST', body); saved = true; $('room-dialog').close(); message('notice',`${editingRoom ? 'แก้ไข' : 'เพิ่ม'}ห้อง ${body.room_number} สำเร็จแล้ว ♡`); }
    catch(error) { message('room-error',error.message); }
    finally { setBusy(false); }
    if (saved) await load();
  });
}
$('reload').onclick = load;
$('logout').onclick = async () => {
  if (busy) return; $('logout').disabled = true;
  try { await api('/auth/logout','POST',{}); lock('ออกจากระบบแล้ว'); location.replace('/'); }
  catch(error) { message('error',error.message); $('logout').disabled = false; }
};
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
async function init() {
  try {
    const {user} = await api('/auth/me'); $('logout').disabled = false;
    if (user.role !== 'ADMIN') { lock('หน้านี้สำหรับเจ้าหน้าที่เท่านั้น'); return; }
    authorized = true; $('access').hidden = true; $('page').hidden = false;
    if (kind === 'residents') { try { const text = sessionStorage.getItem('resident-notice'); if (text) { message('notice',text); sessionStorage.removeItem('resident-notice'); } } catch {} }
    await load();
  } catch(error) {
    lock(error.message); const retry = document.createElement('button'); retry.className = 'secondary'; retry.textContent = 'ลองอีกครั้ง'; retry.onclick = () => location.reload(); $('access').append(retry);
  }
}
init();
