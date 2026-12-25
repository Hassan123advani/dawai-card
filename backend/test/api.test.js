import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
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
const app = createApp({ store, worker, push, log, clock, limits: false, vapidPublicKey: 'pub', origins: ['https://ok.example'] });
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

test('CORS sirf apni website ko', async () => {
  assert.equal((await call('GET', '/api/config', null, { origin: 'https://ok.example' })).headers.get('access-control-allow-origin'), 'https://ok.example');
  assert.equal((await call('GET', '/api/config', null, { origin: 'https://evil.example' })).headers.get('access-control-allow-origin'), null);
});

test('ghalat JSON aur ghalat address par saaf jawab', async () => {
  const r = await fetch(`${base}/api/devices`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
  assert.equal(r.status, 400);
  assert.equal((await call('GET', '/api/kuch-nahi')).body.error.code, 'NOT_FOUND');
  assert.equal((await call('GET', '/api/weather?city=__proto__')).status, 400);
});
