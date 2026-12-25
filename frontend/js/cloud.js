// Backend se baat. Ye sab marzi se hai: net ya backend na ho to app phir bhi poori chalti hai.
import * as db from './db.js';
import { medDay, reminderPlan } from './core.js';

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
export const API = LOCAL ? 'http://localhost:8787' : 'https://dawai-card-api.onrender.com';

export class CloudError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }
export async function call(method, path, body, headers = {}, wait = 75000) {
  const token = db.get('device')?.token;
  let r;
  try {
    r = await fetch(API + path, { method, signal: AbortSignal.timeout(wait), headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token && !headers['x-write-key'] ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new CloudError('OFFLINE', 0); }
  if (r.status === 204) return null;
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new CloudError(j?.error?.code ?? 'INTERNAL', r.status);
  return j;
}
export const cloudText = (e) => ({ OFFLINE: 'انٹرنیٹ نہیں ملا۔ نیٹ چیک کر کے دوبارہ دبائیں۔', TOO_MANY_REQUESTS: 'بہت دفعہ کوشش ہوئی۔ 15 منٹ بعد دوبارہ کریں۔', CODE_NOT_FOUND: 'یہ کوڈ غلط ہے یا پرانا ہو گیا۔ مریض کے فون سے نیا کوڈ لیں۔', NOT_FOUND: 'اس کوڈ کا کوئی بیک اپ نہیں ملا۔ کوڈ دوبارہ دیکھ کر لکھیں۔', TOO_LARGE: 'بیک اپ بہت بڑا ہے۔ نیچے والی بیک اپ فائل بنائیں۔', PUSH_FAILED: 'پیغام نہیں پہنچا۔ نوٹیفکیشن بند کر کے دوبارہ چالو کریں۔', TOO_MANY_WATCHERS: 'اس مریض کے ساتھ پہلے ہی 6 لوگ جڑے ہیں۔' }[e.code] ?? 'کام نہیں ہوا۔ تھوڑی دیر بعد دوبارہ کریں۔');

/* ---------- notification ---------- */
export const pushSupport = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isIPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const keyBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function subscription() {
  if ((await Notification.requestPermission()) !== 'granted') throw new CloudError('DENIED', 0);
  const reg = await navigator.serviceWorker.ready;
  const have = await reg.pushManager.getSubscription();
  if (have) return have.toJSON();
  const { vapidPublicKey } = await call('GET', '/api/config');
  return (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidPublicKey) })).toJSON();
}
/** Is phone ko register karo (mareez ka phone ya ghar wale ka, dono ke liye ek hi). */
export async function register() {
  const sub = await subscription();
  const old = db.get('device');
  if (old) {
    try { await call('PUT', '/api/device', { subscription: sub }); return old; } catch (e) { if (e.status !== 401) throw e; await db.set('device', null); }
  }
  const d = await call('POST', '/api/devices', { subscription: sub, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  const next = { ...old, id: d.id, token: d.token };
  await db.set('device', next);
  return next;
}
export async function turnOn(patientId) { await register(); await db.set('device', { ...db.get('device'), patientId }); await syncPlan(true); }
export async function turnOff() {
  await call('DELETE', '/api/device').catch((e) => { if (e.status !== 401) throw e; });
  await db.set('device', null);
  const reg = await navigator.serviceWorker.ready; await (await reg.pushManager.getSubscription())?.unsubscribe();
}
let lastPlan = null;
/** Card ya waqt badle to backend ko naye waqt do. Dawai ka naam kabhi nahi jata. */
export async function syncPlan(force = false) {
  const d = db.get('device'); const p = d?.patientId && db.patient(d.patientId);
  if (!d?.patientId) return;
  const reminders = p ? reminderPlan(db.medsOf(p.id), p) : [];
  const body = { reminders, grace: d.grace ?? 60 }; const key = JSON.stringify(body);
  if (!force && key === lastPlan) return;
  await call('PUT', '/api/device', body); lastPlan = key;
}
/** Li ya wapas ki khabar. Net na ho to line mein rakh kar baad mein bhejo. */
export async function mark(slot, done, day = medDay()) {
  if (!db.get('device')?.patientId) return;
  const box = db.get('outbox', []).filter((x) => !(x.day === day && x.slot === slot));
  await db.set('outbox', [...box, { day, slot, done }].slice(-40));
  flush();
}
let flushing = false;
export async function flush() {
  if (flushing || !navigator.onLine || !db.get('device')) return;
  flushing = true;
  try { while (db.get('outbox', []).length) { const [x] = db.get('outbox'); await call('POST', '/api/device/done', x); await db.set('outbox', db.get('outbox').filter((y) => y !== x)); } await syncPlan(); } catch { /* agli dafa */ } finally { flushing = false; }
}

/* ---------- band (encrypted) backup: chaabi sirf user ke paas ---------- */
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => ABC[b % 32]).join('').replace(/(.{4})(?=.)/g, '$1-');
const clean = (c) => c.toUpperCase().replace(/[^2-9A-HJ-NP-Z]/g, '');
export const validCode = (c) => clean(c).length === 20;
const enc = new TextEncoder();
async function keys(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(clean(code)), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('dawai-card-backup-v1'), iterations: 310000 }, base, 768));
  const hex = (b) => [...b].map((q) => q.toString(16).padStart(2, '0')).join('');
  return { id: hex(bits.slice(0, 32)), write: hex(bits.slice(32, 64)), key: await crypto.subtle.importKey('raw', bits.slice(64, 96), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const toB64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
export async function seal(code, obj) {
  const k = await keys(code); const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, await pipe(enc.encode(JSON.stringify(obj)), new CompressionStream('gzip'))));
  const all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12);
  return { ...k, data: toB64(all) };
}
export async function unseal(code, data) {
  const { key } = await keys(code); const all = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12)));
  return JSON.parse(new TextDecoder().decode(await pipe(plain, new DecompressionStream('gzip'))));
}
export async function backupUp(code) {
  const s = await seal(code, await db.exportAll({ clips: false }));
  if (s.data.length > 10_500_000) throw new CloudError('TOO_LARGE', 413);
  await call('PUT', `/api/backup/${s.id}`, { data: s.data }, { 'x-write-key': s.write }, 180000);
  await db.set('cloudcode', code); await db.set('cloudat', Date.now());
}
export async function backupDown(code) {
  const { id } = await keys(code); const r = await call('GET', `/api/backup/${id}`, null, {}, 180000);
  await db.importAll(await unseal(code, r.data)); await db.set('cloudcode', code); await db.set('cloudat', r.updatedAt);
}
export async function backupGone(code) { const k = await keys(code); await call('DELETE', `/api/backup/${k.id}`, null, { 'x-write-key': k.write }); await db.set('cloudcode', null); await db.set('cloudat', null); }

export const weather = (city) => call('GET', `/api/weather?city=${encodeURIComponent(city)}`);
