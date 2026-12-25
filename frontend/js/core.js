// App ka hisaab. Yahan screen ya database ka koi kaam nahi, is liye node mein test hota hai.

import { isEn } from './i18n.js';

export const SLOTS = {
  subah: { name: 'صبح', bg: '#FFC93C', ink: '#14231C', icon: 'subah', start: 180 },
  dopahar: { name: 'دوپہر', bg: '#FF8C2B', ink: '#14231C', icon: 'dopahar', start: 660 },
  shaam: { name: 'شام', bg: '#B02E74', ink: '#FFFFFF', icon: 'shaam', start: 960 },
  raat: { name: 'رات', bg: '#1D2B64', ink: '#FFFFFF', icon: 'raat', start: 1200 },
  sehri: { name: 'سحری', bg: '#1F5E73', ink: '#FFFFFF', icon: 'sehri', start: 180 },
  iftar: { name: 'افطار', bg: '#B02E74', ink: '#FFFFFF', icon: 'shaam', start: 960 },
};
export const DAY_SLOTS = ['subah', 'dopahar', 'shaam', 'raat'];
export const RAMZAN_SLOTS = ['sehri', 'iftar', 'raat'];

export const FORMS = {
  goli: { name: 'گولی', one: 'گولی', many: 'گولیاں', fem: true, count: true },
  capsule: { name: 'کیپسول', one: 'کیپسول', many: 'کیپسول', count: true },
  sharbat: { name: 'شربت', one: 'ملی لیٹر', many: 'ملی لیٹر' },
  qatre: { name: 'قطرے', one: 'قطرہ', many: 'قطرے' },
  inhaler: { name: 'انہیلر', one: 'پف', many: 'پف' },
  marham: { name: 'مرہم', one: 'دفعہ لگائیں', many: 'دفعہ لگائیں', fem: true },
  injection: { name: 'انجکشن', one: '', many: '' },
};
export const INJ_UNITS = { unit: 'یونٹ', ml: 'ملی لیٹر', tika: 'ٹیکا' };
export const FOODS = {
  pehle: { name: 'کھانے سے پہلے', clip: 'khane-se-pehle' },
  baad: { name: 'کھانے کے بعد', clip: 'khane-ke-baad' },
  koi: { name: 'کھانے کی کوئی شرط نہیں', clip: 'khane-ki-shart-nahi' },
};
export const TIPS = {
  pani: 'پانی کے ساتھ', hila: 'ہلا کر پئیں', fridge: 'فریج میں رکھیں', neend: 'نیند آ سکتی ہے', bachay: 'بچوں سے دور رکھیں',
};
export const PURPOSES = { bp: 'بی پی', sugar: 'شوگر', dil: 'دل', dard: 'درد', bukhar: 'بخار', pait: 'پیٹ', saans: 'سانس' };
export const REASONS = { bhool: 'بھول گئے', mana: 'منع کیا', tabiyat: 'طبیعت خراب', khatam: 'دوا ختم' };
export const WEEKDAYS = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];
const MONTHS = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
const pad = (n) => String(n).padStart(2, '0');

/* ---------- tareekh: hamesha phone ke local waqt se ---------- */
export const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return dateStr(d); };
export const addMonths = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return dateStr(new Date(y, m - 1 + n, Math.min(d, last)));
};
export const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
export const clock = (ms) => { const d = new Date(ms); return `${d.getHours() % 12 || 12}:${pad(d.getMinutes())}`; };
export const clock12 = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)}`; };
export const urduDate = (s) => { const d = parseDate(s); return { day: d.getDate(), month: MONTHS[d.getMonth()], year: d.getFullYear(), weekday: WEEKDAYS[d.getDay()] }; };

// Raat 12 se 3 baje tak li gayi dawai pichli raat ki ginti jati hai. 3 baje se naya din.
export const medDay = (now = new Date()) => dateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - 3, now.getMinutes()));
const minuteOfMedDay = (now) => { const m = now.getHours() * 60 + now.getMinutes(); return m < 180 ? m + 1440 : m; };
const toMinute = (t) => { const [h, m] = t.split(':').map(Number); const x = h * 60 + m; return x < 180 ? x + 1440 : x; };

/* ---------- waqt ---------- */
export const slotsOf = (patient) => (patient?.ramzan ? RAMZAN_SLOTS : DAY_SLOTS);
const slotStart = (patient, slot) => { const t = patient?.times?.[slot]?.t; return t ? toMinute(t) - 60 : SLOTS[slot].start; };
export function currentSlot(patient, now = new Date()) {
  const m = minuteOfMedDay(now);
  let cur = null;
  for (const s of slotsOf(patient)) if (slotStart(patient, s) <= m) cur = s;
  return cur;
}

/* ---------- dawai ---------- */
export const dosesOf = (med, patient) => (patient?.ramzan ? med.ramzan ?? {} : med.doses ?? {});
export const lastDay = (med) => (med.days ? addDays(med.start, med.days - 1) : null);
export const isDone = (med, day = medDay()) => Boolean(med.days && day > lastDay(med));
export const isActive = (med, day = medDay()) => med.status !== 'band' && !isDone(med, day);
export function runsOn(med, day) {
  if (med.status === 'band' || med.freq === 'prn' || day < med.start || isDone(med, day)) return false;
  return med.freq !== 'hafta' || med.weekdays.includes(parseDate(day).getDay());
}
export const onCard = (med, slot, patient, day = medDay()) => med.freq !== 'prn' && isActive(med, day) && dosesOf(med, patient)[slot] > 0;
export const dueMeds = (meds, slot, patient, day) => meds.filter((m) => runsOn(m, day) && dosesOf(m, patient)[slot] > 0);
export const logId = (day, slot, medId) => `${day}|${slot}|${medId}`;

/** Ek waqt ki dawai ka haal: li, chhooti, abhi, baad (aane wali), na (card banne se pehle ka waqt) */
export function doseState({ log, med, slot, day, patient, now = new Date() }) {
  if (log?.at) return 'li';
  const today = medDay(now);
  if (day > today) return 'baad';
  const order = slotsOf(patient);
  const i = order.indexOf(slot);
  if (med.addedAt && medDay(new Date(med.addedAt)) === day) {
    const added = currentSlot(patient, new Date(med.addedAt));
    if (order.indexOf(added) > i) return 'na';
  }
  if (med.addedAt && medDay(new Date(med.addedAt)) > day) return 'na';
  if (day < today) return 'chhooti';
  const cur = order.indexOf(currentSlot(patient, now));
  return i === cur ? 'abhi' : i > cur ? 'baad' : 'chhooti';
}

export function dailyUse(med, patient) {
  if (med.freq === 'prn') return 0;
  const sum = Object.values(dosesOf(med, patient)).reduce((a, b) => a + (b || 0), 0);
  return med.freq === 'hafta' ? (sum * med.weekdays.length) / 7 : sum;
}
export function daysLeft(med, patient) {
  if (med.stock == null || !FORMS[med.form].count) return null;
  const use = dailyUse(med, patient);
  return use ? Math.floor(med.stock / use) : null;
}
export const isLow = (med, patient) => { const d = daysLeft(med, patient); return d !== null && d <= 3 && isActive(med); };
export const isExpired = (med, day = dateStr(new Date())) => Boolean(med.expiry && med.expiry < day);
export const tagOf = (med, day = medDay()) => (med.tag && day < med.tag.until ? med.tag.kind : null);
export const nameKey = (s) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/* ---------- ginti ke lafz ---------- */
const WORDS = {
  0.5: ['آدھا', 'aadhi'], 1: ['ایک', 'ek'], 1.5: ['ڈیڑھ', 'derh'], 2: ['دو', 'do'], 2.5: ['ڈھائی', 'dhai'], 3: ['تین', 'teen'], 3.5: ['ساڑھے تین', 'saarhe-teen'],
  4: ['چار', 'char'], 5: ['پانچ', 'panch'], 6: ['چھ', 'chhe'], 7: ['سات', 'saat'], 7.5: ['ساڑھے سات', 'saarhe-saat'], 8: ['آٹھ', 'aath'], 9: ['نو', 'nau'], 10: ['دس', 'das'],
  12: ['بارہ', 'barah'], 15: ['پندرہ', 'pandrah'], 20: ['بیس', 'bees'],
};
export const numText = (n) => (n % 1 === 0.5 ? `${Math.floor(n) || ''}½` : String(n));
const EN_UNIT = { goli: ['tablet', 'tablets'], capsule: ['capsule', 'capsules'], sharbat: ['ml', 'ml'], qatre: ['drop', 'drops'], inhaler: ['puff', 'puffs'], marham: ['time: apply', 'times: apply'], unit: ['unit', 'units'], ml: ['ml', 'ml'], tika: ['injection', 'injections'] };
const EN_SLOT = { subah: 'Morning', dopahar: 'Afternoon', shaam: 'Evening', raat: 'Night', sehri: 'Sehri', iftar: 'Iftar' };
const EN_FOOD = { pehle: 'before food', baad: 'after food', koi: 'with or without food' };
export function unitText(med, n) {
  if (isEn()) return EN_UNIT[med.form === 'injection' ? med.unit ?? 'unit' : med.form][n > 1 ? 1 : 0];
  if (med.form === 'injection') return INJ_UNITS[med.unit] ?? 'یونٹ';
  const f = FORMS[med.form];
  return n > 1 ? f.many : f.one;
}
export function doseWords(med, n) {
  if (isEn()) return `${n === 0.5 ? 'half a' : numText(n)} ${unitText(med, n)}`;
  let w = WORDS[n]?.[0] ?? String(n);
  if (n === 0.5 && FORMS[med.form].fem) w = 'آدھی';
  return `${w} ${unitText(med, n)}`;
}
export function doseClip(med, n) {
  const w = WORDS[n]?.[1];
  if (!w) return null;
  const unit = { goli: 'goli', capsule: 'capsule', sharbat: 'ml', qatre: 'qatre', inhaler: 'puff', marham: 'dafa-lagayen', injection: { unit: 'unit', ml: 'ml', tika: 'tika' }[med.unit] }[med.form];
  return unit ? `${w}-${unit}` : null;
}
/** Bolne ka jumla: lafz aur clips dono, ek hi tarteeb mein. */
export function sentence(med, slot, patient) {
  const prn = slot === 'prn';
  const n = prn ? med.prn : dosesOf(med, patient)[slot];
  if (isEn()) return { text: `${prn ? 'Only when needed' : EN_SLOT[slot]}: ${doseWords(med, n).replace('½', ' and a half')}, ${EN_FOOD[med.food]}.`, clips: [] };
  return {
    text: `${prn ? 'صرف ضرورت پڑنے پر' : SLOTS[slot].name}، ${doseWords(med, n)}، ${FOODS[med.food].name}۔`,
    clips: [prn ? 'zaroorat-par' : slot, doseClip(med, n), FOODS[med.food].clip],
  };
}
export function allClips() {
  const out = [
    ...Object.entries(SLOTS).map(([k, s]) => [k, s.name]), ['zaroorat-par', 'صرف ضرورت پڑنے پر'],
    ...Object.values(FOODS).map((f) => [f.clip, f.name]),
  ];
  const common = { goli: [0.5, 1, 1.5, 2, 3, 4], capsule: [1, 2, 3], sharbat: [2.5, 5, 7.5, 10, 15], qatre: [1, 2, 3, 4, 5], inhaler: [1, 2, 3, 4], marham: [1], injection: [5, 10, 15, 20] };
  for (const [form, list] of Object.entries(common)) for (const n of list) { const m = { form, unit: 'unit' }; out.push([doseClip(m, n), doseWords(m, n)]); }
  return out;
}

/* ---------- form ki jaanch: khali khane par wajah batao ---------- */
export const emptyMed = () => ({ id: uid(), name: '', form: null, unit: null, box: null, pill: null, freq: null, doses: {}, prn: null, food: null, forever: null, days: null, weekdays: [], voice: null, rx: null, doctor: '', rxDate: '', purpose: [], stock: null, expiry: '', batch: '', gtin: '', tips: [], start: null });
export function problems(med, step) {
  const p = [];
  const need = (s) => !step || step === s;
  if (need('dawai')) {
    if (!med.box && !med.pill && !med.name.trim()) p.push(['dawai', 'دوا کی تصویر کھینچیں یا نام لکھیں۔ دونوں میں سے ایک ضروری ہے۔']);
    if (!med.form) p.push(['dawai', 'بتائیں کہ یہ گولی ہے، شربت ہے یا کچھ اور۔']);
  }
  if (need('waqt')) {
    if (med.freq === 'prn') { if (!(med.prn > 0)) p.push(['waqt', 'لکھیں کہ ایک دفعہ میں کتنی لینی ہے۔']); }
    else if (!DAY_SLOTS.some((s) => med.doses[s] > 0)) p.push(['waqt', 'کم سے کم ایک وقت پر دوا کی مقدار لکھیں، جیسے پرچی پر لکھی ہے۔']);
    if (med.form === 'injection' && !med.unit) p.push(['waqt', 'انجکشن کی مقدار کس میں ہے؟ یونٹ، ملی لیٹر یا ٹیکا چنیں۔']);
  }
  if (need('khana') && !med.food) p.push(['khana', 'کھانے سے پہلے، بعد میں، یا کوئی شرط نہیں؟ ایک چنیں۔']);
  if (need('din')) {
    if (!med.freq) p.push(['din', 'روزانہ، خاص دن، یا صرف ضرورت پر؟ ایک چنیں۔']);
    if (med.freq === 'hafta' && !med.weekdays.length) p.push(['din', 'ہفتے کا کم سے کم ایک دن چنیں۔']);
    if (med.freq !== 'prn' && !med.forever && !(med.days > 0)) p.push(['din', 'لکھیں کہ کتنے دن لینی ہے، یا "ہمیشہ" چنیں۔']);
  }
  return p;
}
export const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/* ---------- barcode (GS1) ---------- */
export function parseGS1(raw) {
  let s = raw.replace(/^\](d2|C1|Q3|e0)/, '').replace(/^\x1d/, '');
  const out = {};
  const put = (ai, v) => {
    if (ai === '01') out.gtin = v;
    if (ai === '10') out.batch = v;
    if (ai === '17') {
      const y = 2000 + Number(v.slice(0, 2)); const m = Number(v.slice(2, 4)); const d = Number(v.slice(4, 6));
      if (m < 1 || m > 12) return;
      const last = new Date(y, m, 0).getDate(); // din 00 ka matlab mahine ka aakhri din
      if (d <= last) out.expiry = `${y}-${pad(m)}-${pad(d || last)}`;
    }
  };
  if (s.includes('(')) {
    for (const [, ai, v] of s.matchAll(/\((\d{2,4})\)([^(]*)/g)) put(ai, v.trim());
    return out;
  }
  const fixed = { '00': 18, '01': 14, '02': 14, '11': 6, '12': 6, '13': 6, '15': 6, '16': 6, '17': 6, '20': 2 };
  while (s.length > 2) {
    const ai = s.slice(0, 2);
    if (fixed[ai]) { const v = s.slice(2, 2 + fixed[ai]); if (v.length < fixed[ai] || !/^\d+$/.test(v)) break; put(ai, v); s = s.slice(2 + fixed[ai]).replace(/^\x1d/, ''); continue; }
    if (!['10', '21', '22'].includes(ai)) {
      const end = s.indexOf('\x1d'); if (end < 0) break; s = s.slice(end + 1); continue;
    }
    const end = s.indexOf('\x1d');
    put(ai, end < 0 ? s.slice(2) : s.slice(2, end));
    if (end < 0) break;
    s = s.slice(end + 1);
  }
  return out;
}

/* ---------- QR: sirf dawai ka likha data ---------- */
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const FK = Object.keys(FORMS); const FD = Object.keys(FOODS); const TK = Object.keys(TIPS); const UK = Object.keys(INJ_UNITS);
export function packMeds(meds, { demo = false } = {}) {
  const rows = meds.map((m) => [
    m.name.trim(), FK.indexOf(m.form), FD.indexOf(m.food), m.freq === 'prn' ? [m.prn] : DAY_SLOTS.map((s) => m.doses[s] || 0),
    m.freq === 'hafta' ? m.weekdays.join('') : 0, m.days ? lastDay(m) : 0, m.tips.map((t) => TK.indexOf(t)).join('') || 0, m.unit ? UK.indexOf(m.unit) : 0,
  ]);
  return b64(new TextEncoder().encode(JSON.stringify([1, demo ? 1 : 0, rows])));
}
export function unpackMeds(code) {
  try {
    const [v, demo, rows] = JSON.parse(new TextDecoder().decode(unb64(code)));
    if (v !== 1 || !Array.isArray(rows) || rows.length > 40) return null;
    const num = (x) => (Number.isFinite(x) && x > 0 && x <= 500 ? x : 0);
    const meds = rows.map(([name, f, food, d, wd, until, tips, unit]) => {
      if (!FK[f] || !FD[food] || !Array.isArray(d)) throw new Error('kharab');
      const prn = d.length === 1;
      return {
        ...emptyMed(), name: String(name).slice(0, 80), form: FK[f], food: FD[food], unit: FK[f] === 'injection' ? UK[unit] ?? 'unit' : null,
        freq: prn ? 'prn' : wd ? 'hafta' : 'roz', prn: prn ? num(d[0]) : null,
        doses: prn ? {} : Object.fromEntries(DAY_SLOTS.map((s, i) => [s, num(d[i])]).filter(([, x]) => x)),
        weekdays: wd ? [...String(wd)].map(Number).filter((x) => x <= 6) : [], until: /^\d{4}-\d\d-\d\d$/.test(until) ? until : null,
        tips: tips ? [...String(tips)].map((i) => TK[i]).filter(Boolean) : [],
      };
    });
    return { demo: Boolean(demo), meds };
  } catch { return null; }
}

/* ---------- yaad dehani ---------- */
/** Har waqt ke liye: kaun se din aur kab tak. Dawai ka naam is mein kabhi nahi hota. */
export function reminderPlan(meds, patient, day = medDay()) {
  const out = [];
  for (const slot of slotsOf(patient)) {
    const t = patient.times?.[slot]?.t;
    const list = meds.filter((m) => onCard(m, slot, patient, day));
    if (!t || !list.length) continue;
    const daily = list.some((m) => m.freq !== 'hafta');
    const days = daily ? [0, 1, 2, 3, 4, 5, 6] : [...new Set(list.flatMap((m) => m.weekdays))].sort();
    const ends = list.map(lastDay);
    out.push({ t, slot, days, from: null, until: ends.includes(null) ? null : ends.sort().at(-1) });
  }
  return out;
}
const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const stamp = (day, t) => `${day.replaceAll('-', '')}T${t.replace(':', '')}00`;
function firstRun(r, day) { let d = day; for (let i = 0; i < 7 && !r.days.includes(parseDate(d).getDay()); i++) d = addDays(d, 1); return r.t < '03:00' ? addDays(d, 1) : d; }
function rule(r) {
  const shift = r.t < '03:00' ? 1 : 0;
  const base = r.days.length === 7 ? 'FREQ=DAILY' : `FREQ=WEEKLY;BYDAY=${r.days.map((d) => BY[(d + shift) % 7]).join(',')}`;
  return `RRULE:${base}${r.until ? `;UNTIL=${stamp(addDays(r.until, shift), '23:59')}` : ''}`;
}
const TITLE = 'Dawai ka waqt';
const plus = (t, min) => { const [h, m] = t.split(':').map(Number); const x = h * 60 + m + min; return `${pad(Math.floor(x / 60) % 24)}:${pad(x % 60)}`; };
export function ics(events) {
  const now = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const body = events.flatMap((e) => ['BEGIN:VEVENT', `UID:${uid()}@dawai-card`, `DTSTAMP:${now}`, `DTSTART:${stamp(e.day, e.t)}`, 'DURATION:PT10M', ...(e.rule ? [e.rule] : []), `SUMMARY:${e.title}`,
    ...(e.before ?? [0]).flatMap((min) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e.title}`, `TRIGGER:-PT${min}M`, 'END:VALARM']), 'END:VEVENT']);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Private Doctor//UR', 'CALSCALE:GREGORIAN', ...body, 'END:VCALENDAR', ''].join('\r\n');
}
export const medEvents = (plan, day = medDay()) => plan.map((r) => ({ day: firstRun(r, day), t: r.t, rule: rule(r), title: TITLE }));
export function googleLink(e) {
  const end = plus(e.t, 10);
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${stamp(e.day, e.t)}/${stamp(end < e.t ? addDays(e.day, 1) : e.day, end)}`, ctz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (e.rule) q.set('recur', e.rule);
  return `https://calendar.google.com/calendar/render?${q}`;
}

/* ---------- samajh ka test ---------- */
const shuffle = (a, rnd) => a.map((x) => [rnd(), x]).sort((p, q) => p[0] - q[0]).map((x) => x[1]);
const firstDose = (m, patient) => dosesOf(m, patient)[slotsOf(patient).find((s) => onCard(m, s, patient))];
export function quiz(meds, patient, rnd = Math.random) {
  const live = meds.filter((m) => m.freq !== 'prn' && isActive(m));
  const slots = slotsOf(patient).filter((s) => live.some((m) => onCard(m, s, patient)));
  const qs = [];
  for (const slot of shuffle(slots, rnd)) {
    const right = live.filter((m) => onCard(m, slot, patient)); const wrong = live.filter((m) => !onCard(m, slot, patient));
    if (wrong.length) qs.push({ kind: 'dawai', slot, right: right.map((m) => m.id), options: shuffle([shuffle(right, rnd)[0], ...shuffle(wrong, rnd).slice(0, 3)], rnd).map((m) => m.id) });
  }
  const more = shuffle(live, rnd).flatMap((m) => [
    { kind: 'waqt', med: m.id, right: slotsOf(patient).filter((s) => onCard(m, s, patient)), options: slotsOf(patient) },
    ...(m.food !== 'koi' ? [{ kind: 'khana', med: m.id, right: [m.food], options: ['pehle', 'baad'] }] : []),
    { kind: 'ginti', med: m.id, slot: slotsOf(patient).find((s) => onCard(m, s, patient)), right: [firstDose(m, patient)], options: [firstDose(m, patient), firstDose(m, patient) + 1, firstDose(m, patient) + 2] },
  ]);
  return [...qs.slice(0, 3), ...more].slice(0, 3);
}

/* ---------- bachon ke teeke (EPI Pakistan) aur hamal ---------- */
export const EPI = [
  { key: 'birth', when: 'پیدائش کے وقت', at: (d) => d, vaccines: ['BCG', 'OPV-0', 'Hepatitis B'] },
  { key: 'w6', when: '6 ہفتے', at: (d) => addDays(d, 42), vaccines: ['OPV-1', 'Rotavirus-1', 'Pneumococcal-1', 'Pentavalent-1'] },
  { key: 'w10', when: '10 ہفتے', at: (d) => addDays(d, 70), vaccines: ['OPV-2', 'Rotavirus-2', 'Pneumococcal-2', 'Pentavalent-2'] },
  { key: 'w14', when: '14 ہفتے', at: (d) => addDays(d, 98), vaccines: ['OPV-3', 'IPV-1', 'Pneumococcal-3', 'Pentavalent-3'] },
  { key: 'm9', when: '9 مہینے', at: (d) => addMonths(d, 9), vaccines: ['IPV-2', 'MR-1', 'Typhoid (TCV)'] },
  { key: 'm15', when: '15 مہینے', at: (d) => addMonths(d, 15), vaccines: ['MR-2'] },
];
export const ANC_WEEKS = [12, 20, 26, 30, 34, 36, 38, 40];
