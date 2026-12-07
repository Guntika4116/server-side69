const form = document.getElementById('login-form');
const submit = document.getElementById('submit');
const password = document.getElementById('password');
const toggle = document.getElementById('toggle-password');
const errorBox = document.getElementById('login-error');
const status = document.getElementById('session-status');
let busy = false;
let authRevision = 0;

function showError(element, message) {
  element.textContent = message;
  element.hidden = !message;
}
async function request(path, body) {
  let response;
  try {
    response = await fetch(`/api/v1/auth/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error('เชื่อมต่อไม่ได้ในขณะนี้ ลองตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้งนะ');
  }
  let data;
  try { data = await response.json(); }
  catch { throw new Error('ระบบยังไม่พร้อมใช้งาน กรุณาลองอีกครั้ง'); }
  if (!response.ok) {
    const error = new Error(response.status >= 500
      ? 'ระบบขัดข้องชั่วคราว กรุณาลองใหม่หรือติดต่อเจ้าหน้าที่หอพัก'
      : data.message || 'ทำรายการไม่สำเร็จ กรุณาลองใหม่');
    error.status = response.status;
    throw error;
  }
  return data;
}
function showUser(user, focus = true) {
  if (user.role === 'ADMIN') {
    password.value = '';
    location.replace('/admin.html');
    return;
  }
  if (user.role === 'RESIDENT') { password.value = ''; location.replace('/my-parcels.html'); return; }
  document.getElementById('greeting').textContent = `สวัสดี ${user.full_name} พร้อมดูพัสดุของคุณแล้ว`;
  document.getElementById('login-panel').hidden = true;
  document.getElementById('success-panel').hidden = false;
  password.value = '';
  password.type = 'password';
  toggle.textContent = 'แสดง';
  toggle.setAttribute('aria-label', 'แสดงรหัสผ่าน');
  toggle.setAttribute('aria-pressed', 'false');
  showError(errorBox, '');
  status.textContent = '';
  if (focus) document.getElementById('success-title').focus();
}
toggle.addEventListener('click', () => {
  const visible = password.type === 'password';
  password.type = visible ? 'text' : 'password';
  toggle.textContent = visible ? 'ซ่อน' : 'แสดง';
  toggle.setAttribute('aria-label', visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน');
  toggle.setAttribute('aria-pressed', String(visible));
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  ++authRevision;
  showError(errorBox, '');
  if (new TextEncoder().encode(password.value).length > 72) {
    showError(errorBox, 'รหัสผ่านยาวเกินที่ระบบรองรับ (72 bytes)');
    return;
  }
  busy = true;
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  document.getElementById('submit-label').textContent = 'กำลังเข้าสู่ระบบ…';
  status.textContent = 'น้องกล่องกำลังตรวจสอบบัญชีให้';
  try {
    const data = await request('login', {
      email: document.getElementById('email').value.trim(),
      password: password.value,
    });
    showUser(data.user);
  } catch (error) {
    status.textContent = '';
    showError(errorBox, error.message);
  } finally {
    busy = false;
    submit.disabled = false;
    form.removeAttribute('aria-busy');
    document.getElementById('submit-label').textContent = 'เข้าสู่ระบบ';
  }
});
const dialog = document.getElementById('help-dialog');
for (const id of ['help-open', 'password-help']) {
  document.getElementById(id).addEventListener('click', () => dialog.showModal());
}
document.getElementById('logout').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  ++authRevision;
  const logoutError = document.getElementById('logout-error');
  showError(logoutError, '');
  try {
    await request('logout', {});
    form.reset();
    document.getElementById('success-panel').hidden = true;
    document.getElementById('login-panel').hidden = false;
    document.getElementById('email').focus();
  } catch (error) { showError(logoutError, error.message); }
  finally { button.disabled = false; }
});
const revision = authRevision;
request('me').then(data => {
  if (revision === authRevision) showUser(data.user, false);
}).catch(error => {
  if (revision !== authRevision) return;
  status.textContent = '';
  if (error.status !== 401) showError(errorBox, error.message);
});
