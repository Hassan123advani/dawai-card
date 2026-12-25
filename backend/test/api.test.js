import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createAccounts, googleClient } from '../src/accounts.js';
import { createApp } from '../src/app.js';
import { memoryStore } from '../src/store-memory.js';
import { toUtc } from '../src/time.js';
import { createWorker } from '../src/worker.js';

let now = toUtc('2026-12-25', '07:00', 'Asia/Karachi');
const pushes = [];
let answer = 'sent';
const push = async (sub, p) => { pushes.push({ to: sub.endpoint, ...p }); return answer; };
const store = memoryStore();
const log = () => {};
const clock = () => now;
const worker = createWorker({ store, push, log, clock });
// Google ki jagah: 'code=ali' wala URL ali ka login hai
const googleCalls = [];
const fakeGoogle = async (url, { body }) => {
  const b = JSON.parse(body); const m = url.split(':').pop(); googleCalls.push(m);
  const ok = (j, status = 200) => ({ ok: status < 400, status, json: async () => j });
  if (m === 'createAuthUri') return ok({ authUri: `https://accounts.google.com/o/oauth2/auth?redirect_uri=${encodeURIComponent(b.continueUri)}`, sessionId: 'session-12345' });
  if (m === 'delete') return ok({});
  const who = new URL(b.requestUri).searchParams.get('code');
  return who === 'ghalat' || b.sessionId !== 'session-12345' ? ok({ error: { message: 'INVALID_IDP_RESPONSE' } }, 400) : ok({ providerId: 'google.com', federatedId: `https://accounts.google.com/${who}`, idToken: 't', displayName: who, email: `${who}@example.com` });
};
const accounts = createAccounts({ store, key: 'ab'.repeat(32), clock });
const app = createApp({ accounts, google: googleClient('k', log, fakeGoogle), store, worker, push, log, clock, limits: false, vapidPublicKey: 'pub', origins: ['https://ok.example'] });
let base; let server;
before(() => new Promise((r) => { server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r(); }); }));
after(() => server.close());

const call = async (method, path, body, headers = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body && JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : null, headers: r.headers };
};
const sub = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: 'abc', auth: 'def' } });
const register = async (n) => { const r = await call('POST', '/api/devices', { subscription: sub(n), tz: 'Asia/Karachi' }); return { id: r.body.id, h: { authorization: `Bearer ${r.body.token}` } }; };
const days = [0, 1, 2, 3, 4, 5, 6];

test('ghair push URL aur ghalat body mana hai', async () => {
  for (const endpoint of ['http://169.254.169.254/x', 'https://evil.example/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com:8080/x']) {
    const r = await call('POST', '/api/devices', { subscription: { ...sub(1), endpoint }, tz: 'Asia/Karachi' });
    assert.equal(r.status, 400, endpoint);
  }
  assert.equal((await call('POST', '/api/devices', { subscription: sub(1), tz: 'Mars/Base' })).status, 400);
});

test('token ke baghair ya ghalat token par 401', async () => {
  const a = await register('a');
  assert.equal((await call('PUT', '/api/device', { reminders: [] })).status, 401);
  assert.equal((await call('PUT', '/api/device', { reminders: [] }, { authorization: `Bearer ${a.id}.ghalat` })).status, 401);
});

test('poora safar: yaad dehani, dobara, ghar walon ko khabar, li to khamoshi', async () => {
  const p = await register('mareez'); const w = await register('beti');
  const other = await register('ghair');
  assert.equal((await call('PUT', '/api/device', { reminders: [{ t: '08:00', slot: 'subah', days }] }, p.h)).body.reminders, 1);
  assert.equal(store.getWake(), toUtc('2026-12-25', '08:00', 'Asia/Karachi'));
  const { code } = (await call('POST', '/api/family/invite', {}, p.h)).body;
  assert.match(code, /^\d{8}$/);
  assert.equal((await call('POST', '/api/family/join', { code }, w.h)).status, 200);
  assert.equal((await call('POST', '/api/family/join', { code }, other.h)).status, 404, 'code ek hi dafa chalta hai');

  const at = async (t) => { now = toUtc('2026-12-25', t, 'Asia/Karachi'); pushes.length = 0; await worker.tick(); return pushes.map((x) => `${x.kind}:${x.to.split('/').pop()}`); };
  assert.deepEqual(await at('08:00'), ['waqt:mareez']);
  assert.deepEqual(await at('08:01'), [], 'dobara chale to doosri notification nahi');
  assert.deepEqual(await at('08:15'), ['dobara:mareez']);
  assert.deepEqual(await at('09:00'), ['ghar:beti']);

  await call('POST', '/api/device/done', { day: '2026-12-25', slot: 'subah', done: true }, p.h);
  const s = (await call('GET', '/api/family/status', null, w.h)).body.patients;
  assert.equal(s.length, 1); assert.ok(s[0].slots[0].doneAt);
  assert.equal((await call('GET', '/api/family/status', null, other.h)).body.patients.length, 0);

  await call('DELETE', '/api/family/watchers', null, p.h);
  assert.equal((await call('GET', '/api/family/status', null, w.h)).body.patients.length, 0, 'hatane ke baad kuch nazar na aaye');
});

test('waqt aane ke baad phone plan dobara bheje to bhi yaad dehani jati hai', async () => {
  const d = await register('dobara'); const plan = { reminders: [{ t: '10:00', slot: 'subah', days }] };
  now = toUtc('2026-12-27', '09:00', 'Asia/Karachi'); await call('PUT', '/api/device', plan, d.h);
  now = toUtc('2026-12-27', '10:00', 'Asia/Karachi') + 2000; await call('PUT', '/api/device', plan, d.h);
  pushes.length = 0; await worker.tick();
  assert.deepEqual(pushes.filter((x) => x.to.endsWith('dobara')).map((x) => x.kind), ['waqt']);
  await call('DELETE', '/api/device', null, d.h);
});

test('band phone khud hat jata hai', async () => {
  const d = await register('band');
  now = toUtc('2026-12-26', '07:00', 'Asia/Karachi');
  await call('PUT', '/api/device', { reminders: [{ t: '08:00', slot: 'subah', days }] }, d.h);
  now = toUtc('2026-12-26', '08:00', 'Asia/Karachi');
  answer = 'gone'; await worker.tick(); answer = 'sent';
  assert.equal(await store.getDevice(d.id), null);
});

test('backup: sirf chaabi wala badal ya mita sakta hai', async () => {
  const id = 'a'.repeat(64); const key = { 'x-write-key': 'b'.repeat(64) }; const data = 'QUJD'.repeat(20);
  assert.equal((await call('PUT', `/api/backup/${id}`, { data }, key)).status, 200);
  assert.equal((await call('GET', `/api/backup/${id}`)).body.data, data);
  assert.equal((await call('PUT', `/api/backup/${id}`, { data }, { 'x-write-key': 'c'.repeat(64) })).status, 404);
  assert.equal((await call('DELETE', `/api/backup/${id}`, null, { 'x-write-key': 'c'.repeat(64) })).status, 404);
  assert.equal((await call('DELETE', `/api/backup/${id}`, null, key)).status, 204);
  assert.equal((await call('GET', `/api/backup/${id}`)).status, 404);
});

const login = (who, extra = {}) => call('POST', '/api/auth/google/finish', { callback: `https://ok.example/?state=s&code=${who}`, sessionId: 'session-12345', ...extra });
const as = (r) => ({ authorization: `Bearer ${r.body.token}` });

test('login sirf hamare pate par, ghalat jawab par 401', async () => {
  assert.equal((await call('POST', '/api/auth/google/start', { returnTo: 'https://evil.example/' })).status, 400);
  const s = await call('POST', '/api/auth/google/start', { returnTo: 'https://ok.example/' });
  assert.match(s.body.url, /^https:\/\/accounts\.google\.com\//);
  assert.equal((await login('ghalat')).status, 401);
  assert.equal((await login('ali', { sessionId: 'kisi-aur-ka' })).status, 401);
  assert.equal((await login('ali', { callback: 'https://evil.example/?code=ali' })).status, 400);
});
test('wohi account doosre phone par wohi code, doosra banda alag', async () => {
  const code = 'ABCD-EFGH-JKLM-NPQR-STUV';
  const one = await login('ali'); assert.equal(one.body.code, null);
  assert.equal((await call('PUT', '/api/account/code', { code }, as(one))).body.code, code);
  const two = await login('ali'); assert.equal(two.body.code, code);
  assert.equal((await call('PUT', '/api/account/code', { code: 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ' }, as(two))).body.code, code, 'pehla code hi rehta hai');
  assert.equal((await login('sara')).body.code, null);
  const id = one.body.token.split('.')[0]; const saved = JSON.stringify(await store.getAccount(id));
  assert.ok(!saved.includes(code) && !saved.includes('ali') && !saved.includes(one.body.token.split('.')[1]), 'code, naam, email aur token khule nahi pare');
  assert.ok(googleCalls.includes('delete'), 'Firebase wala naam aur email bhi mita');
});
test('logout ke baad token bekar, purana session khatam', async () => {
  const r = await login('omar'); const r2 = await login('omar');
  assert.equal((await call('POST', '/api/account/logout', {}, as(r))).status, 204);
  assert.equal((await call('GET', '/api/account', null, as(r))).status, 401);
  assert.equal((await call('GET', '/api/account', null, as(r2))).status, 200);
  assert.equal((await call('GET', '/api/account', null, { authorization: `Bearer ${r2.body.token}x` })).status, 401);
  now += 181 * 86400000; assert.equal((await call('GET', '/api/account', null, as(r2))).status, 401); now -= 181 * 86400000;
  assert.equal((await call('DELETE', '/api/account', null, as(r2))).status, 204);
  assert.equal((await call('GET', '/api/account', null, as(r2))).status, 401);
});
test('doosre phone ka naya backup chupke se nahi mitta', async () => {
  const url = `/api/backup/${'d'.repeat(64)}`; const key = { 'x-write-key': 'e'.repeat(64) }; const data = 'QUJD'.repeat(20); const put = (stamp, bases) => call('PUT', url, { data, stamp, bases }, key);
  assert.equal((await put('phone-a-1', [])).status, 200);
  assert.equal((await put('phone-b-1', [])).body.error.code, 'NEWER_BACKUP');
  assert.equal((await put('phone-b-1', ['phone-a-1'])).status, 200);
  assert.equal((await put('phone-a-2', ['phone-a-1'])).status, 409);
  assert.equal((await put('phone-a-2', undefined)).status, 200, 'user khud kahe to badal sakta hai');
});

test('CORS sirf apni website ko', async () => {
  assert.equal((await call('GET', '/api/config', null, { origin: 'https://ok.example' })).headers.get('access-control-allow-origin'), 'https://ok.example');
  assert.equal((await call('GET', '/api/config', null, { origin: 'https://evil.example' })).headers.get('access-control-allow-origin'), null);
});

test('ghalat JSON aur ghalat address par saaf jawab', async () => {
  const r = await fetch(`${base}/api/devices`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
  assert.equal(r.status, 400);
  assert.equal((await call('GET', '/api/kuch-nahi')).body.error.code, 'NOT_FOUND');
});
