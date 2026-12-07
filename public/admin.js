import { summarize, newestFirst } from './admin-data.js';
const $ = id => document.getElementById(id);
let parcels = [];
let loading = false;
let refreshQueued = false;
let authorized = false;
const number = new Intl.NumberFormat('th-TH');
const dateTime = new Intl.DateTimeFormat('th-TH', { day:'numeric', month:'short', year:'2-digit', hour:'2-digit', minute:'2-digit', timeZone:'Asia/Bangkok' });
function message(id, text) { $(id).textContent = text; $(id).hidden = !text; }
function lock(messageText) {
  authorized = false;
  parcels = [];
  $('dashboard').hidden = true;
  $('recent-rows').replaceChildren();
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  $('access').replaceChildren(document.createTextNode(messageText));
  const link = document.createElement('a'); link.href = '/'; link.textContent = 'กลับหน้าเข้าสู่ระบบ';
  $('access').append(document.createElement('br'), link); $('access').hidden = false;
}
async function api(path, body) {
  let response;
  try {
    response = await fetch(`/api/v1${path}`, { method:body === undefined ? 'GET':'POST', credentials:'same-origin',
      headers:body === undefined ? {} : {'Content-Type':'application/json'}, body:body === undefined ? undefined : JSON.stringify(body), signal:AbortSignal.timeout(15000) });
  } catch { throw new Error('เชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง'); }
  let data;
  try { data = await response.json(); } catch { throw new Error('ระบบยังไม่พร้อมใช้งาน กรุณาลองอีกครั้ง'); }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) lock(response.status === 401 ? 'กรุณาเข้าสู่ระบบอีกครั้ง' : 'หน้านี้สำหรับเจ้าหน้าที่เท่านั้น');
    throw new Error(response.status >= 500 ? 'โหลดข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง' : data.message || 'ทำรายการไม่สำเร็จ');
  }
  return data;
}
function renderRows(target, items) {
  $(target).replaceChildren();
  for (const p of items) {
    const row = document.createElement('tr');
    const tracking = document.createElement('td');
    const strong = document.createElement('a'); strong.textContent = p.tracking_number; strong.href = `/parcel-detail.html?id=${p.id}`;
    const small = document.createElement('small'); small.textContent = p.courier;
    tracking.append(strong, small); row.append(tracking);
    for (const text of [p.recipient_name, p.room_number_at_receipt, dateTime.format(new Date(p.received_at))]) {
      const cell = document.createElement('td'); cell.textContent = text; row.append(cell);
    }
    const status = document.createElement('td'); const badge = document.createElement('span');
    badge.className = p.status === 'PICKED_UP' ? 'badge done':'badge';
    badge.textContent = p.status === 'PICKED_UP' ? '✓ รับแล้ว':'◷ รอรับ';
    status.append(badge); row.append(status); $(target).append(row);
  }
}
async function refresh() {
  if (!authorized) return;
  if (loading) { refreshQueued = true; return; }
  loading = true; $('refresh').disabled = true; $('dashboard').setAttribute('aria-busy', 'true');
  message('load-error', ''); $('updated').textContent = 'กำลังอัปเดต…';
  try {
    const data = await api('/parcels');
    if (!authorized) return;
    parcels = newestFirst(data.parcels);
    const counts = summarize(parcels);
    $('waiting-count').textContent = number.format(counts.waiting); $('collected-count').textContent = number.format(counts.collected);
    renderRows('recent-rows', parcels.slice(0, 5));
    $('recent-empty').hidden = parcels.length > 0; $('recent-status').hidden = true;
    $('updated').textContent = `อัปเดต ${dateTime.format(new Date())}`;
    for (const button of document.querySelectorAll('[data-list]')) button.disabled = false;
  } catch (error) {
    message('load-error', error.message + ' กด “อัปเดตข้อมูล” เพื่อลองใหม่');
    $('updated').textContent = 'ยังอัปเดตไม่สำเร็จ';
    // Do not present stale totals as current after a failed refresh.
    parcels = []; $('waiting-count').textContent = '—'; $('collected-count').textContent = '—';
    $('recent-rows').replaceChildren(); $('recent-empty').hidden = true;
    message('recent-status', 'ยังโหลดรายการไม่ได้');
    for (const button of document.querySelectorAll('[data-list]')) button.disabled = true;
  } finally {
    loading = false; $('refresh').disabled = false; $('dashboard').removeAttribute('aria-busy');
    if (refreshQueued) { refreshQueued = false; await refresh(); }
  }
}
for (const button of document.querySelectorAll('[data-create]')) button.addEventListener('click', () => {
  if (authorized) location.assign('/parcel-new.html');
});
for (const button of document.querySelectorAll('[data-list]')) button.addEventListener('click', () => {
  if (authorized) location.assign('/parcels.html' + (button.dataset.list ? `?status=${button.dataset.list}` : ''));
});
$('refresh').addEventListener('click', refresh);
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
$('logout').addEventListener('click', async () => {
  $('logout').disabled = true;
  try { await api('/auth/logout', {}); lock('ออกจากระบบแล้ว'); location.replace('/'); }
  catch(error) { message('load-error', error.message); $('logout').disabled = false; }
});
$('today').textContent = new Intl.DateTimeFormat('th-TH', { day:'numeric', month:'long', year:'numeric', timeZone:'Asia/Bangkok' }).format(new Date());
async function init() {
  try {
    const { user } = await api('/auth/me');
    $('logout').disabled = false;
    if (user.role !== 'ADMIN') { lock('หน้านี้สำหรับเจ้าหน้าที่เท่านั้น'); return; }
    authorized = true; $('access').hidden = true; $('dashboard').hidden = false; await refresh();
  } catch(error) {
    if (!$('access').querySelector('a')) {
      lock(error.message);
      const retry = document.createElement('button'); retry.className = 'secondary'; retry.textContent = 'ลองอีกครั้ง';
      retry.addEventListener('click', () => location.reload()); $('access').append(retry);
    }
  }
}
init();
