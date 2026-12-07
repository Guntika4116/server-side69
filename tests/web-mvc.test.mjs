import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';
import { pages } from '../src/controllers/pageConfig.js';
import { renderView } from './render-view.mjs';

// No database needed: HTTP/session/EJS are real; only the database boundary is stubbed.
test('all EJS views compile, include shared navigation, and escape database text', async () => {
  for (const pageName of Object.keys(pages)) {
    const html = await renderView(pageName, {
      user: { id: 1, role: pages[pageName].role, full_name: '<script>alert(1)</script>' },
    });
    assert.match(html, /<!doctype html>/i);
    assert.doesNotMatch(html, /<%/);
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
    if (!['index', 'test-ui'].includes(pageName)) assert.match(html, /&lt;script&gt;/);
  }
});

test('real HTTP login, EJS data rendering, roles, ownership, old URLs and logout', async t => {
  process.env.SESSION_SECRET = 'test-only-session-secret';
  const { default: app } = await import('../src/app.js');
  const passwordHash = await bcrypt.hash('test-password-123', 4);
  const users = [
    { id: 1, full_name: '<b>Staff</b>', email: 'staff@example.test', role: 'ADMIN', is_active: true, password_hash: passwordHash },
    { id: 2, full_name: 'Resident', email: 'resident@example.test', role: 'RESIDENT', room_id: 1, room_number: '203', floor: 2, is_active: true, password_hash: passwordHash },
  ];
  const parcel = { id: 3, tracking_number: '<img src=x onerror=alert(1)>', courier: 'Test', recipient_id: 2, recipient_name: 'Resident', room_number_at_receipt: '203', status: 'WAITING', received_at: new Date().toISOString() };
  const originalQuery = pool.query;
  pool.query = async (sql, values = []) => {
    let rows = [];
    if (sql.includes('WHERE email =')) rows = users.filter(u => u.email === values[0]);
    else if (sql.includes('WHERE u.id =') && sql.includes('is_active')) rows = users.filter(u => u.id === values[0] && u.is_active);
    else if (sql.includes('WHERE p.id =')) rows = parcel.id === values[0] && (values[1] === 'ADMIN' || parcel.recipient_id === values[2]) ? [parcel] : [];
    else if (sql.includes('FROM parcels')) rows = [parcel];
    else if (sql.includes('FROM rooms')) rows = [{ id: 1, room_number: '203', floor: 2 }];
    else if (sql.includes('FROM users')) rows = [users[1]];
    return { rows, rowCount: rows.length };
  };
  let server;
  try {
    server = await new Promise((resolve, reject) => {
      const s = app.listen(0, '127.0.0.1', error => error ? reject(error) : resolve(s)); s.on('error', reject);
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    const request = (path, cookie, options = {}) => fetch(base + path, { redirect: 'manual', ...options, headers: { ...(cookie ? { cookie } : {}), ...options.headers } });
    const login = async email => {
      const response = await request('/api/v1/auth/login', null, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'test-password-123' }) });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('set-cookie'), /HttpOnly/i);
      return response.headers.get('set-cookie').split(';')[0];
    };
    await t.test('public login, protected redirect, JSON API 401 and assets', async () => {
      assert.equal((await request('/')).status, 200);
      assert.equal((await request('/admin.html')).status, 302);
      assert.equal((await request('/api/v1/rooms')).status, 401);
      assert.equal((await request('/admin.css')).status, 200);
      assert.equal((await request('/src/views/admin.ejs')).status, 404);
    });
    const staffCookie = await login(users[0].email);
    await t.test('every staff page renders via both URL forms with safe model data', async () => {
      for (const [name, config] of Object.entries(pages)) {
        if (config.role !== 'ADMIN') continue;
        for (const suffix of ['', '.html']) {
          const response = await request(`/${name}${suffix}?id=3`, staffCookie);
          assert.equal(response.status, 200, name);
          const html = await response.text();
          assert.doesNotMatch(html, /<%|<b>Staff<\/b>|<img src=x onerror/);
          if (['parcels', 'admin', 'parcel-detail', 'parcel-edit'].includes(name)) assert.match(html, /&lt;img/);
          assert.equal(response.headers.get('cache-control'), 'no-store');
        }
      }
      assert.equal((await request('/parcel-detail.html?id=abc', staffCookie)).status, 400);
      assert.equal((await request('/parcel-detail.html?id=999', staffCookie)).status, 404);
      assert.equal((await request('/parcels.html?status=BAD', staffCookie)).status, 400);
    });
    const residentCookie = await login(users[1].email);
    await t.test('resident pages, role denial, account data and record ownership', async () => {
      for (const name of ['my-parcels', 'my-account', 'my-parcel']) assert.equal((await request(`/${name}.html?id=3`, residentCookie)).status, 200);
      assert.equal((await request('/admin.html', residentCookie)).status, 403);
      assert.equal((await request('/my-parcels.html', staffCookie)).status, 403);
      assert.match(await (await request('/my-account', residentCookie)).text(), /resident@example.test/);
      parcel.recipient_id = 99;
      assert.equal((await request('/my-parcel.html?id=3', residentCookie)).status, 404);
      parcel.recipient_id = 2;
    });
    await t.test('logout destroys the real session and denies the previous cookie', async () => {
      assert.equal((await request('/api/v1/auth/logout', staffCookie, { method: 'POST' })).status, 200);
      assert.equal((await request('/admin.html', staffCookie)).status, 302);
      assert.equal((await request('/api/v1/auth/me', staffCookie)).status, 401);
      users[1].is_active = false;
      assert.equal((await request('/my-account.html', residentCookie)).status, 302);
    });
  } finally {
    pool.query = originalQuery;
    if (server) await new Promise(resolve => server.close(resolve));
  }
});
