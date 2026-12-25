// Sara data isi phone mein: IndexedDB. Chhoti cheezein memory mein bhi rakhte hain taake screen foran khule.
import { dateStr, emptyMed, medDay, uid } from './core.js';

const NAME = 'dawai-card'; const STORES = ['kv', 'patients', 'meds', 'logs', 'items', 'blobs'];
let db;
export const data = { kv: {}, patients: [], meds: [], logs: new Map(), items: [] };

const wrap = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const store = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
function done(tx) { return new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); }); }

export async function open() {
  const req = indexedDB.open(NAME, 1);
  req.onupgradeneeded = () => { for (const s of STORES) req.result.createObjectStore(s, { keyPath: 'id' }); };
  db = await wrap(req);
  db.onversionchange = () => db.close();
  await load();
  navigator.storage?.persist?.().catch(() => {});
}
async function load() {
  data.kv = Object.fromEntries((await wrap(store('kv').getAll())).map((r) => [r.id, r.v]));
  data.patients = (await wrap(store('patients').getAll())).sort((a, b) => a.createdAt - b.createdAt);
  data.meds = (await wrap(store('meds').getAll())).sort((a, b) => a.addedAt - b.addedAt);
  data.logs = new Map((await wrap(store('logs').getAll())).map((r) => [r.id, r]));
  data.items = await wrap(store('items').getAll());
}

export const get = (k, fallback = null) => data.kv[k] ?? fallback;
export async function set(k, v) {
  if (v === null || v === undefined) { delete data.kv[k]; await wrap(store('kv', 'readwrite').delete(k)); return; }
  data.kv[k] = v; await wrap(store('kv', 'readwrite').put({ id: k, v }));
}
let touch = () => {};
export const onTouch = (fn) => { touch = fn; };
async function save(name, row) { await wrap(store(name, 'readwrite').put(row)); touch(); }
function putIn(list, row) { const i = list.findIndex((r) => r.id === row.id); if (i < 0) list.push(row); else list[i] = row; }

/* mareez aur dawaiyan */
export const patient = (id) => data.patients.find((p) => p.id === id);
export const med = (id) => data.meds.find((m) => m.id === id);
export const medsOf = (pid) => data.meds.filter((m) => m.patientId === pid);
export async function savePatient(p) { putIn(data.patients, p); await save('patients', p); changed(); return p; }
export async function saveMed(m) { putIn(data.meds, m); await save('meds', m); changed(); return m; }
export const newPatient = (name, more = {}) => ({ id: uid(), name, createdAt: Date.now(), times: {}, ramzan: false, contacts: [], blood: '', allergy: '', ...more });

/** Mareez ko hatao aur poori naqal lauta do taake "Wapas layein" chal sake. */
export async function removePatient(id) {
  const mine = (r) => r.patientId === id;
  const kept = { patient: patient(id), meds: data.meds.filter(mine), logs: [...data.logs.values()].filter(mine), items: data.items.filter(mine) };
  const tx = db.transaction(['patients', 'meds', 'logs', 'items'], 'readwrite');
  tx.objectStore('patients').delete(id);
  for (const s of ['meds', 'logs', 'items']) for (const r of kept[s]) tx.objectStore(s).delete(r.id);
  await done(tx); await load(); changed();
  return kept;
}
export async function restorePatient(kept) {
  const tx = db.transaction(['patients', 'meds', 'logs', 'items'], 'readwrite');
  tx.objectStore('patients').put(kept.patient);
  for (const s of ['meds', 'logs', 'items']) for (const r of kept[s]) tx.objectStore(s).put(r);
  await done(tx); await load(); changed();
}

/* li, chhooti */
export async function saveLog(row) { data.logs.set(row.id, row); await save('logs', row); }
export async function dropLog(id) { data.logs.delete(id); await wrap(store('logs', 'readwrite').delete(id)); touch(); }

/* baqi sab: bp, sugar, takleef, report, bacha, kharcha */
export const items = (type, pid) => data.items.filter((i) => i.type === type && (!pid || i.patientId === pid)).sort((a, b) => b.at - a.at);
export async function saveItem(type, row) { const r = { id: uid(), at: Date.now(), ...row, type }; putIn(data.items, r); await save('items', r); return r; }
export async function dropItem(id) { data.items = data.items.filter((i) => i.id !== id); await wrap(store('items', 'readwrite').delete(id)); touch(); }

/* photo aur awaaz */
const urls = new Map();
export async function saveBlob(blob, id = uid()) { await save('blobs', { id, blob, at: Date.now() }); if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } return id; }
export async function blob(id) { return id ? (await wrap(store('blobs').get(id)))?.blob ?? null : null; }
export async function dropBlob(id) { urls.delete(id); await wrap(store('blobs', 'readwrite').delete(id)); }
export async function url(id) {
  if (!id) return null;
  if (!urls.has(id)) { const b = await blob(id); if (!b) return null; urls.set(id, URL.createObjectURL(b)); }
  return urls.get(id);
}
export async function clipIds() { return (await wrap(store('blobs').getAllKeys())).filter((k) => String(k).startsWith('clip:')); }

/** Jo photo ya awaaz ab kisi dawai mein nahi, usay hata do taake phone na bhare. */
export async function tidy() {
  const text = JSON.stringify([data.meds, data.items, data.kv]);
  const dayAgo = Date.now() - 86400000;
  const rows = await wrap(store('blobs').getAll());
  for (const r of rows) if (!String(r.id).startsWith('clip:') && r.at < dayAgo && !text.includes(r.id)) await dropBlob(r.id);
}

/* backup */
const toB64 = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const fromB64 = (s, type) => new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type });
const PRIVATE = ['mode', 'device', 'outbox', 'rung', 'cloudcode', 'cloudat', 'account', 'sync', 'dirty', 'clash', 'loginseen', 'mausam', 'invite'];
export async function exportAll({ clips = true } = {}) {
  const blobs = [];
  for (const r of await wrap(store('blobs').getAll())) if (clips || !r.id.startsWith('clip:')) blobs.push({ id: r.id, type: r.blob.type, d: await toB64(r.blob) });
  return { app: 'dawai-card', v: 1, date: dateStr(new Date()), kv: Object.fromEntries(Object.entries(data.kv).filter(([k]) => !PRIVATE.includes(k))), patients: data.patients, meds: data.meds, logs: [...data.logs.values()], items: data.items, blobs };
}
export async function importAll(j) {
  const ok = j?.app === 'dawai-card' && j.v === 1 && ['patients', 'meds', 'logs', 'items', 'blobs'].every((k) => Array.isArray(j[k]) && j[k].every((r) => typeof r?.id === 'string'));
  if (!ok) throw new Error('not-a-backup');
  const blobs = j.blobs.map((b) => ({ id: b.id, blob: fromB64(b.d, b.type), at: Date.now() }));
  const tx = db.transaction(STORES, 'readwrite'); // ya sab aaye ya kuch bhi nahi
  for (const s of ['patients', 'meds', 'logs', 'items']) for (const r of j[s]) tx.objectStore(s).put(r);
  for (const r of blobs) tx.objectStore('blobs').put(r);
  for (const [id, v] of Object.entries(j.kv ?? {})) if (!PRIVATE.includes(id)) tx.objectStore('kv').put({ id, v });
  await done(tx); await load(); changed();
}
export async function wipe() {
  const tx = db.transaction(STORES, 'readwrite');
  for (const s of STORES) tx.objectStore(s).clear();
  await done(tx); await load(); changed();
}

const watchers = [];
export const onChange = (fn) => watchers.push(fn);
function changed() { for (const fn of watchers) fn(); touch(); }

/* demo card: farzi naam, farzi mareez */
export function demoMeds() {
  const today = medDay(); const m = (x) => ({ ...emptyMed(), patientId: 'demo', freq: 'roz', forever: true, start: today, addedAt: 0, status: 'jari', demo: true, ...x });
  return [
    m({ id: 'demo-a', name: 'Demo goli A', form: 'goli', doses: { subah: 1, raat: 1 }, food: 'baad', look: '#E9EEF0' }),
    m({ id: 'demo-b', name: 'Demo capsule B', form: 'capsule', doses: { dopahar: 2 }, food: 'pehle', look: '#C8372D' }),
    m({ id: 'demo-c', name: 'Demo sharbat C', form: 'sharbat', doses: { shaam: 5 }, food: 'baad', look: '#8A4B1F' }),
    m({ id: 'demo-d', name: 'Demo goli D', form: 'goli', freq: 'prn', prn: 1, doses: {}, food: 'koi', look: '#F2D16B' }),
  ];
}
export const demoPatient = () => ({ id: 'demo', name: 'Demo', times: {}, contacts: [], demo: true, blood: '', allergy: '' });
