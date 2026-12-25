import { ApiError } from './errors.js';

const SLOTS = ['subah', 'dopahar', 'shaam', 'raat', 'sehri', 'iftar'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const B64 = /^[A-Za-z0-9_-]+={0,2}$/;
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];

const bad = (message) => { throw new ApiError(400, 'VALIDATION_FAILED', message); };
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function subscription(v) {
  if (!isObj(v) || typeof v.endpoint !== 'string' || v.endpoint.length > 1024 || !isObj(v.keys)) bad('subscription is invalid');
  let url;
  try { url = new URL(v.endpoint); } catch { bad('subscription endpoint is invalid'); }
  // Client ka diya hua URL hum khud kholte hain, is liye sirf asli push companies ki ijazat hai.
  if (url.protocol !== 'https:' || url.port || url.username || !PUSH_HOSTS.some((h) => h.test(url.hostname))) bad('subscription endpoint is not a known push service');
  const { p256dh, auth } = v.keys;
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || !B64.test(p256dh) || !B64.test(auth) || p256dh.length > 200 || auth.length > 100) bad('subscription keys are invalid');
  return { endpoint: url.href, keys: { p256dh, auth } };
}

export function timezone(v) {
  if (typeof v !== 'string' || v.length > 60) bad('tz is invalid');
  try { new Intl.DateTimeFormat('en', { timeZone: v }); } catch { bad('tz is invalid'); }
  return v;
}

export function reminders(v) {
  if (!Array.isArray(v) || v.length > 60) bad('reminders must be a list of at most 60');
  return v.map((r) => {
    if (!isObj(r) || !TIME.test(r.t) || !SLOTS.includes(r.slot)) bad('reminder needs a valid t and slot');
    if (!Array.isArray(r.days) || !r.days.length || r.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) bad('reminder days must be 0 to 6');
    for (const k of ['from', 'until']) if (r[k] != null && !DATE.test(r[k])) bad(`reminder ${k} must be a date`);
    return { t: r.t, slot: r.slot, days: [...new Set(r.days)], from: r.from ?? null, until: r.until ?? null };
  });
}

export function grace(v) {
  if (![30, 60, 120].includes(v)) bad('grace must be 30, 60 or 120');
  return v;
}

export function doneMark(v) {
  if (!isObj(v) || !DATE.test(v.day) || !SLOTS.includes(v.slot) || typeof v.done !== 'boolean') bad('day, slot and done are required');
  return { day: v.day, slot: v.slot, done: v.done };
}

export function inviteCode(v) {
  const code = typeof v === 'string' ? v.replace(/\D/g, '') : '';
  if (!/^\d{8}$/.test(code)) bad('code must be 8 digits');
  return code;
}

export const HEX64 = /^[a-f0-9]{64}$/;
export function hex64(v, name) {
  if (typeof v !== 'string' || !HEX64.test(v)) bad(`${name} is invalid`);
  return v;
}

export function cipherText(v) {
  if (typeof v !== 'string' || v.length < 40 || v.length > 11_000_000 || !/^[A-Za-z0-9+/=]+$/.test(v)) bad('data is invalid');
  return v;
}
