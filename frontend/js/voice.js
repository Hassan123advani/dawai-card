// Awaaz ki tarteeb: helper ki recording, phir hamare clips, phir phone ki Urdu voice. Hindi ya English voice se Urdu kabhi nahi.
import * as db from './db.js';
import { isEn, t } from './i18n.js';

let audio; let stopNow = () => {}; let turn = 0;
const files = new Map();
let voices = [];
const readVoices = () => { voices = globalThis.speechSynthesis?.getVoices() ?? []; };
readVoices();
globalThis.speechSynthesis?.addEventListener?.('voiceschanged', readVoices);
// Har zuban apni hi voice se: Urdu sirf Urdu voice, English sirf English voice.
const pickVoice = () => (isEn() ? voices.find((v) => /^en[-_](PK|GB|IN)/i.test(v.lang)) ?? voices.find((v) => /^en([-_]|$)/i.test(v.lang)) : voices.find((v) => /^ur([-_]|$)/i.test(v.lang)));

async function clipUrl(name) {
  if (!name) return null;
  const own = await db.url(`clip:${name}`);
  if (own) return own;
  if (!files.has(name)) {
    files.set(name, fetch(`audio/${name}.mp3`).then(async (r) => (r.ok && /audio|octet/.test(r.headers.get('content-type') ?? '') ? URL.createObjectURL(await r.blob()) : null)).catch(() => null));
  }
  return files.get(name);
}
function play(url) {
  return new Promise((ok) => {
    audio ??= new Audio();
    const end = (r) => { audio.onended = audio.onerror = null; stopNow = () => {}; ok(r); };
    stopNow = () => { audio.pause(); end(false); };
    audio.onended = () => end(true); audio.onerror = () => end(false);
    audio.src = url; audio.play().catch(() => end(false));
  });
}
function tts(text) {
  const v = pickVoice(); text = t(text);
  if (!v) return Promise.resolve(false);
  return new Promise((ok) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = 0.85;
    // Kuch phone "end" ka ishara nahi dete, is liye had se zyada intezaar nahi.
    const t = setTimeout(() => end(true), 4000 + text.length * 160);
    const end = (r) => { clearTimeout(t); u.onend = u.onerror = null; stopNow = () => {}; ok(r); };
    u.onend = () => end(true); u.onerror = () => end(false);
    stopNow = () => { speechSynthesis.cancel(); end(false); };
    speechSynthesis.speak(u);
  });
}
export function stop() { turn++; stopNow(); globalThis.speechSynthesis?.cancel(); }
export const hasVoice = () => Boolean(pickVoice());

/** Ek jumla. Ek bhi clip kam ho to adhoora nahi chalta, seedha phone ki Urdu voice par jata hai. */
async function one({ voice, clips = [], text }, mine) {
  const rec = await db.url(voice);
  if (mine !== turn) return false;
  if (rec) return play(rec);
  if (clips.length && !isEn()) { // clips Urdu mein hain
    const list = await Promise.all(clips.map(clipUrl));
    if (mine !== turn) return false;
    if (list.every(Boolean)) { for (const u of list) if (mine !== turn || !(await play(u))) return false; return true; }
  }
  return text ? tts(text) : false;
}
/** Kai jumle bari bari. onStart screen par us dawai ko roshan karta hai. Jawab: koi awaaz mili ya nahi. */
export async function say(list, onStart = () => {}) {
  stop();
  const mine = turn; let any = false;
  for (const x of Array.isArray(list) ? list : [list]) {
    if (mine !== turn) return true;
    onStart(x);
    const ok = await one(x, mine);
    any ||= ok;
    if (!ok && mine === turn && x.key) await new Promise((r) => setTimeout(r, 900)); // awaaz na ho to bhi roshni bari bari chale
  }
  if (mine === turn) onStart(null);
  return any || mine !== turn;
}

/* ---------- recording ---------- */
export async function recorder() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const type = ['audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const parts = [];
  r.ondataavailable = (e) => e.data.size && parts.push(e.data);
  r.start();
  return { stop: () => new Promise((ok) => { r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); ok(new Blob(parts, { type: (r.mimeType || type || 'audio/webm').split(';')[0] })); }; r.stop(); }) };
}

/* ---------- alarm ki ghanti ---------- */
let ctx;
export function wakeSound() { try { ctx ??= new AudioContext(); ctx.resume(); } catch { /* purana browser */ } }
export function bell() {
  if (!ctx) return () => {};
  const ring = () => [0, 0.35, 0.7].forEach((t, i) => {
    const o = ctx.createOscillator(); const v = ctx.createGain(); const at = ctx.currentTime + t;
    o.frequency.value = [659, 784, 988][i]; v.gain.setValueAtTime(0.0001, at); v.gain.exponentialRampToValueAtTime(0.5, at + 0.03); v.gain.exponentialRampToValueAtTime(0.0001, at + 0.33);
    o.connect(v).connect(ctx.destination); o.start(at); o.stop(at + 0.35);
  });
  ring(); const id = setInterval(ring, 2500);
  return () => clearInterval(id);
}
export function tickSound() {
  if (!ctx) return;
  const o = ctx.createOscillator(); const v = ctx.createGain(); o.frequency.value = 880; v.gain.value = 0.12;
  o.connect(v).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.08);
}
