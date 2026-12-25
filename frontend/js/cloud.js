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
    r = await fetch(API + path, { method, signal: AbortSignal.timeout(wait), headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token && !headers['x-write-key'] && !headers.authorization ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new CloudError('OFFLINE', 0); }
  if (r.status === 204) return null;
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new CloudError(j?.error?.code ?? 'INTERNAL', r.status);
  return j;
}
export const cloudText = (e) => ({ OFFLINE: 'انٹرنیٹ نہیں ملا۔ نیٹ چیک کر کے دوبارہ دبائیں۔', TOO_MANY_REQUESTS: 'بہت دفعہ کوشش ہوئی۔ 15 منٹ بعد دوبارہ کریں۔', CODE_NOT_FOUND: 'یہ کوڈ غلط ہے یا پرانا ہو گیا۔ مریض کے فون سے نیا کوڈ لیں۔', NOT_FOUND: 'اس کوڈ کا کوئی بیک اپ نہیں ملا۔ کوڈ دوبارہ دیکھ کر لکھیں۔', LOGIN_FAILED: 'گوگل سے لاگ اِن نہیں ہو سکا۔ دوبارہ کوشش کریں، یا بغیر لاگ اِن چلائیں۔', LOGIN_CLOSED: 'لاگ اِن مکمل نہیں ہوا۔ چاہیں تو دوبارہ دبائیں، یا بغیر لاگ اِن چلائیں۔', GOOGLE_UNAVAILABLE: 'گوگل نے جواب نہیں دیا۔ تھوڑی دیر بعد دوبارہ کریں۔', UNAUTHENTICATED: 'لاگ اِن پرانا ہو گیا۔ دوبارہ لاگ اِن کریں۔', NEWER_BACKUP: 'دوسرے فون پر نیا بیک اپ ہے۔ نیچے چنیں کہ کون سا رکھنا ہے۔', TOO_LARGE: 'بیک اپ بہت بڑا ہے۔ نیچے والی بیک اپ فائل بنائیں۔', PUSH_FAILED: 'پیغام نہیں پہنچا۔ نوٹیفکیشن بند کر کے دوبارہ چالو کریں۔', TOO_MANY_WATCHERS: 'اس مریض کے ساتھ پہلے ہی 6 لوگ جڑے ہیں۔' }[e.code] ?? 'کام نہیں ہوا۔ تھوڑی دیر بعد دوبارہ کریں۔');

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
let flushing = false; let more = false;
export async function flush() {
  if (!navigator.onLine || !db.get('device')) return;
  if (flushing) { more = true; return; } // pehli khabar ja rahi hai, us ke foran baad ye bhi
  flushing = true;
  try {
    do {
      more = false;
      while (db.get('outbox', []).length) { const [x] = db.get('outbox'); await call('POST', '/api/device/done', x); await db.set('outbox', db.get('outbox', []).filter((y) => y !== x)); }
      await syncPlan();
    } while (more);
  } catch { /* neeche wali ghari dobara koshish karegi */ } finally { flushing = false; }
}
setInterval(() => { if (db.get('outbox', []).length) flush(); }, 60000);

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
/** Is code ka backup maujood hai ya nahi. */
export async function backupInfo(code) { const { id } = await keys(code); try { await call('GET', `/api/backup/${id}`, null, {}, 180000); return true; } catch (e) { if (e.status === 404) return false; throw e; } }
export async function backupUp(code, { force = false } = {}) {
  const s = await seal(code, await db.exportAll({ clips: false }));
  if (s.data.length > 10_500_000) throw new CloudError('TOO_LARGE', 413);
  // Net beech mein kat jaye to bhi pehchan sakein ke server wala backup hamara hi tha.
  const known = db.get('sync', {}); const stamp = crypto.randomUUID();
  await db.set('sync', { done: known.done ?? null, sent: stamp });
  const r = await call('PUT', `/api/backup/${s.id}`, { data: s.data, stamp, ...(force ? {} : { bases: [known.done, known.sent].filter(Boolean) }) }, { 'x-write-key': s.write }, 180000);
  await db.set('sync', { done: stamp }); await db.set('cloudcode', code); await db.set('cloudat', r.updatedAt);
}
export async function backupDown(code) {
  const { id } = await keys(code); const r = await call('GET', `/api/backup/${id}`, null, {}, 180000);
  await db.importAll(await unseal(code, r.data)); await db.set('sync', r.stamp ? { done: r.stamp } : {}); await db.set('cloudcode', code); await db.set('cloudat', r.updatedAt);
}
export async function backupGone(code) { const k = await keys(code); await call('DELETE', `/api/backup/${k.id}`, null, { 'x-write-key': k.write }); await db.set('cloudcode', null); await db.set('cloudat', null); await db.set('sync', null); }

/* ---------- mausam: phone seedha Open-Meteo se leta hai, sirf shehar ki jagah jati hai ---------- */
const PLACE = { karachi: [24.86, 67.01], hyderabad: [25.39, 68.37], sukkur: [27.7, 68.86], larkana: [27.56, 68.21], lahore: [31.55, 74.34], islamabad: [33.69, 73.05], faisalabad: [31.42, 73.09], multan: [30.2, 71.47], peshawar: [34.01, 71.58], quetta: [30.18, 67.0] };
async function openMeteo(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000), referrerPolicy: 'no-referrer' }).catch(() => { throw new CloudError('OFFLINE', 0); });
  if (!r.ok) throw new CloudError('WEATHER', r.status);
  return r.json();
}
export async function weather(city) {
  const old = db.get('mausam'); if (old?.city === city && Date.now() - old.at < 30 * 60000) return old;
  const [lat, lon] = PLACE[city]; const q = `latitude=${lat}&longitude=${lon}&timezone=Asia%2FKarachi`;
  try {
    const [w, a] = await Promise.all([
      openMeteo(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m&daily=apparent_temperature_max&forecast_days=2`),
      openMeteo(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=us_aqi`).catch(() => null),
    ]);
    const [feelsMaxToday, feelsMaxTomorrow] = w.daily.apparent_temperature_max;
    const now = { city, at: Date.now(), temp: w.current.temperature_2m, feelsMaxToday, feelsMaxTomorrow, aqi: a?.current?.us_aqi ?? null };
    await db.set('mausam', now); return now;
  } catch (e) { if (old?.city === city && Date.now() - old.at < 6 * 3600000) return old; throw e; } // purana haal apne waqt ke saath
}
