// Google login aur us ke saath khud-ba-khud backup. Marzi se hai: baghair login ke app poori chalti hai.
import * as db from './db.js';
import * as cloud from './cloud.js';

export const me = () => db.get('account');
const auth = () => ({ authorization: `Bearer ${me()?.token}` });
const TRY = 'pd-login'; // Google par jane se pehle yahan, wapas aa kar milate hain
let answer = null;

/** Google se wapsi par URL mein code hota hai. Foran hata do taake history ya link mein na rahe. */
export function catchReturn() {
  const q = new URLSearchParams(location.search);
  if (!q.has('state') || !(q.has('code') || q.has('error'))) return false;
  answer = { callback: location.href.split('#')[0], error: q.get('error') };
  history.replaceState(null, '', '/#/login/wapas');
  return true;
}
export async function start() {
  const { url, sessionId } = await cloud.call('POST', '/api/auth/google/start', { returnTo: `${location.origin}/` });
  if (new URL(url).hostname !== 'accounts.google.com') throw new cloud.CloudError('LOGIN_FAILED', 0);
  localStorage.setItem(TRY, JSON.stringify({ sessionId, at: Date.now() }));
  location.assign(url);
}
/** Jawab: 'naya' (pehli dafa), 'wapas' (cards aa gaye), 'poocho' (dono jagah card hain) */
export async function finish() {
  const a = answer; answer = null; let mine = null;
  try { mine = JSON.parse(localStorage.getItem(TRY)); } catch { /* kharab */ }
  localStorage.removeItem(TRY);
  if (!a || a.error || !mine || Date.now() - mine.at > 15 * 60000) throw new cloud.CloudError(a?.error ? 'LOGIN_CLOSED' : 'LOGIN_FAILED', 0);
  const r = await cloud.call('POST', '/api/auth/google/finish', { callback: a.callback, sessionId: mine.sessionId });
  await db.set('account', { token: r.token, name: r.name, email: r.email }); await db.set('loginseen', true); await db.set('clash', null);
  const code = r.code ?? (await cloud.call('PUT', '/api/account/code', { code: db.get('cloudcode') ?? cloud.newCode() }, auth())).code;
  const same = code === db.get('cloudcode'); await db.set('cloudcode', code);
  if (r.code && !same) {
    await db.set('sync', null);
    if (await cloud.backupInfo(code)) {
      if (db.data.patients.length) { await db.set('clash', true); return 'poocho'; }
      await cloud.backupDown(code); return 'wapas';
    }
  }
  await db.set('dirty', db.data.patients.length > 0); autoBackup(true); return 'naya';
}
export async function logout() {
  await cloud.call('POST', '/api/account/logout', {}, auth()).catch((e) => { if (e.status !== 401) throw e; });
  await forget();
}
async function forget() { for (const k of ['account', 'cloudcode', 'cloudat', 'sync', 'clash', 'dirty']) await db.set(k, null); }
/** Account aur us ka backup dono hamesha ke liye. */
export async function erase() {
  const code = db.get('cloudcode');
  if (code) await cloud.backupGone(code).catch((e) => { if (e.status !== 404) throw e; });
  await cloud.call('DELETE', '/api/account', null, auth()).catch((e) => { if (e.status !== 401) throw e; });
  await forget();
}

/* ---------- khud backup: badlav ke baad, par 10 minute mein ek se zyada nahi ---------- */
let busy = false; let timer; let last = 0; const EVERY = 10 * 60000;
export function touched() { if (!me() || busy) return; if (!db.get('dirty')) db.set('dirty', true); clearTimeout(timer); timer = setTimeout(autoBackup, Math.max(20000, last + EVERY - Date.now())); }
export async function autoBackup(now = false) {
  if (busy || !me() || !db.get('dirty') || db.get('clash') || !navigator.onLine || (!now && Date.now() - last < EVERY)) return;
  busy = true; last = Date.now();
  try { await db.set('dirty', null); await cloud.backupUp(db.get('cloudcode')); } catch (e) { await db.set('dirty', true); if (e.code === 'NEWER_BACKUP') await db.set('clash', true); } finally { busy = false; }
}
export function startAuto() { db.onTouch(touched); autoBackup(); setInterval(autoBackup, 5 * 60000); addEventListener('online', () => autoBackup()); }

export const useOther = async () => { await cloud.backupDown(db.get('cloudcode')); await db.set('clash', null); await db.set('dirty', true); await autoBackup(true); };
export const useThis = async () => { await cloud.backupUp(db.get('cloudcode'), { force: true }); await db.set('clash', null); await db.set('dirty', null); };
