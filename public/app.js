const $ = (id) => document.getElementById(id);
let user = null;
let loadedId = null;

function session(value) {
  user = value;
  $('session').textContent = user
    ? `เข้าสู่ระบบ: ${user.full_name} (${user.role})`
    : 'ยังไม่ได้เข้าสู่ระบบ';
}

function resetData() {
  $('rows').replaceChildren();
  $('resident-list').textContent = 'ยังไม่ได้โหลดผู้พักอาศัย';
  $('edit').reset();
  $('parcel-id').value = '';
  loadedId = null;
  $('save-edit').disabled = true;
}

async function api(path, method = 'GET', body) {
  const response = await fetch(`/api/v1${path}`, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  $('result-status').textContent = `${method} ${path} → ${response.status}`;
  $('result').textContent = JSON.stringify(data, null, 2);
  if (response.status === 401) {
    session(null);
    resetData();
  }
  if (!response.ok) throw new Error(data.message || 'คำขอไม่สำเร็จ');
  return data;
}

function action(id, event, task) {
  $(id).addEventListener(event, async (e) => {
    e.preventDefault();
    const button = e.submitter || (e.currentTarget.tagName === 'BUTTON' ? e.currentTarget : null);
    if (button) button.disabled = true;
    try { await task(); }
    catch (error) { $('result-status').textContent += ` — ${error.message}`; }
    finally { if (button) button.disabled = button.id === 'save-edit' && loadedId === null; }
  });
}

function parcelId() {
  const id = Number($('parcel-id').value);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new Error('กรุณาระบุรหัสพัสดุให้ถูกต้อง');
  return id;
}

async function detail() {
  loadedId = null;
  $('save-edit').disabled = true;
  $('edit').reset();
  const id = parcelId();
  const { parcel } = await api(`/parcels/${id}`);
  for (const name of ['tracking_number', 'courier', 'note']) {
    $('edit').elements[name].value = parcel[name] ?? '';
  }
  loadedId = id;
  $('save-edit').disabled = false;
}

action('login', 'submit', async () => {
  const body = Object.fromEntries(new FormData($('login')));
  const data = await api('/auth/login', 'POST', body);
  resetData();
  session(data.user);
  $('login').elements.password.value = '';
});
action('me', 'click', async () => session((await api('/auth/me')).user));
action('logout', 'click', async () => {
  await api('/auth/logout', 'POST');
  session(null);
  resetData();
});
action('load', 'click', async () => {
  $('rows').replaceChildren();
  if (!user) session((await api('/auth/me')).user);
  const path = user.role === 'ADMIN' ? '/parcels' : '/parcels/me';
  const { parcels } = await api(`${path}?status=${encodeURIComponent($('status').value)}`.replace(/\?status=$/, ''));
  if (!parcels.length) {
    const row = $('rows').insertRow();
    const cell = row.insertCell();
    cell.colSpan = 6;
    cell.textContent = 'ไม่พบพัสดุ';
  }
  for (const parcel of parcels) {
    const row = $('rows').insertRow();
    for (const value of [parcel.id, parcel.tracking_number, parcel.courier,
      `${parcel.recipient_name ?? user.full_name} / ${parcel.room_number_at_receipt}`, parcel.status]) {
      row.insertCell().textContent = value;
    }
    const button = document.createElement('button');
    button.textContent = 'เลือกพัสดุ';
    button.onclick = () => {
      $('parcel-id').value = parcel.id;
      $('parcel-id').dispatchEvent(new Event('input'));
      $('detail').click();
    };
    row.insertCell().append(button);
  }
});
action('residents', 'click', async () => {
  $('resident-list').textContent = 'กำลังโหลด…';
  try {
    const { residents } = await api('/residents');
    $('resident-list').textContent = residents.map(r =>
      `ID ${r.id} | ${r.full_name} | ห้อง ${r.room_number} | ${r.is_active ? 'ใช้งาน' : 'ปิดบัญชี'}`
    ).join('\n') || 'ไม่พบผู้พักอาศัย';
  } catch (error) {
    $('resident-list').textContent = 'โหลดผู้พักอาศัยไม่สำเร็จ';
    throw error;
  }
});
action('create', 'submit', async () => {
  const body = Object.fromEntries(new FormData($('create')));
  body.recipient_id = Number(body.recipient_id);
  const { parcel } = await api('/parcels', 'POST', body);
  $('parcel-id').value = parcel.id;
  $('parcel-id').dispatchEvent(new Event('input'));
  $('create').reset();
});
action('detail', 'click', detail);
$('parcel-id').addEventListener('input', () => {
  loadedId = null;
  $('save-edit').disabled = true;
  $('edit').reset();
});
action('edit', 'submit', async () => {
  const id = parcelId();
  if (loadedId !== id) throw new Error('กรุณาโหลดรายละเอียดพัสดุก่อนแก้ไข');
  await api(`/parcels/${id}`, 'PATCH', Object.fromEntries(new FormData($('edit'))));
  $('rows').replaceChildren();
});
action('pickup', 'click', async () => {
  const id = parcelId();
  if (!confirm(`ยืนยันว่าผู้รับได้รับพัสดุ ID ${id} แล้ว?`)) return;
  await api(`/parcels/${id}/pickup`, 'PATCH');
  $('rows').replaceChildren();
});

api('/auth/me').then(data => session(data.user)).catch(() => {
  if (!user) session(null);
});
