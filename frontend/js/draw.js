// Card, sticker, wallpaper aur doctor ka safha: sab yahin canvas par khud bante hain, font load hone ke baad.
import * as db from './db.js';
import { ICONS } from './icons.js';
import { isEn, t as tr } from './i18n.js';
import { DAY_SLOTS, FOODS, FORMS, PURPOSES, SLOTS, addDays, clock, dateStr, doseState, dosesOf, isActive, lastDay, logId, medDay, numText, onCard, runsOn, slotsOf, tagOf, unitText, urduDate } from './core.js';

const INK = '#14231C'; const SOFT = '#46564D'; const LINE = '#C9D8D0'; const GREEN = '#0B6B4F'; const RED = '#B3261E';
let fonts;
const ready = () => (fonts ??= Promise.all(['400 40px Nastaliq', '700 40px Nastaliq'].map((f) => document.fonts.load(f, 'صبح دوا')).concat(['400 40px Lexend', '700 40px Lexend'].map((f) => document.fonts.load(f, 'Aa 123')))));

const imgs = new Map();
function image(src) { return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }); }
function iconImg(name, color = INK, look) {
  const k = `${name}|${color}|${look}`;
  if (!imgs.has(k)) {
    const d = ICONS[name] ?? ICONS.goli; const [, , w, h] = d.box.split(' ');
    const body = d.body.replaceAll('currentColor', color).replace(/var\(--med,([^)]+)\)/g, (_, c) => look ?? c);
    imgs.set(k, image(`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${d.box}" width="${w * 6}" height="${h * 6}">${body}</svg>`)}`));
  }
  return imgs.get(k);
}
export function sheet(w, h) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.direction = 'rtl';
  return { c, x, w, h };
}
/** cy lafz ke beech ki jagah hai. Lafz chaurai se bara ho to khud chhota hota hai. */
function text(x, s, px, cy, size, { color = INK, bold = true, align = 'center', max = Infinity, dir = 'rtl' } = {}) {
  let z = size; let t = String(tr(String(s))); if (isEn()) dir = 'ltr'; x.direction = dir; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'alphabetic';
  const font = () => { x.font = `${bold ? 700 : 400} ${z}px Lexend, Nastaliq`; };
  font();
  while (x.measureText(t).width > max && z > size * 0.55) { z -= 2; font(); }
  while (x.measureText(t).width > max && t.length > 3) t = `${t.replace(/…$/, '').slice(0, -1)}…`;
  const m = x.measureText(t);
  x.fillText(t, px, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  return m.width;
}
function wrap(x, s, size, max, bold = false) {
  s = tr(String(s)); x.font = `${bold ? 700 : 400} ${size}px Lexend, Nastaliq`;
  const lines = []; let cur = '';
  for (const w of String(s).split(/\s+/)) { const t = cur ? `${cur} ${w}` : w; if (x.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; }
  return [...lines, cur].filter(Boolean);
}
function box(x, l, t, w, h, { r = 24, fill, stroke, lw = 4, dash = [] } = {}) {
  x.beginPath(); x.roundRect(l, t, w, h, r);
  if (fill) { x.fillStyle = fill; x.fill(); }
  if (stroke) { x.lineWidth = lw; x.strokeStyle = stroke; x.setLineDash(dash); x.stroke(); x.setLineDash([]); }
}
async function pic(x, name, cx, cy, h, color, look) { const i = await iconImg(name, color, look); if (!i) return; const w = (h * i.width) / i.height; x.drawImage(i, cx - w / 2, cy - h / 2, w, h); }
async function photo(x, m, l, t, s, r = 28) {
  const u = await db.url(m.box ?? m.pill); const i = u && (await image(u));
  if (!i) { box(x, l, t, s, s, { r, fill: '#E3F0EA', stroke: LINE }); await pic(x, m.form, l + s / 2, t + s / 2, s * 0.62, INK, m.look); return; }
  x.save(); x.beginPath(); x.roundRect(l, t, s, s, r); x.clip();
  const k = Math.max(s / i.width, s / i.height); x.drawImage(i, l + (s - i.width * k) / 2, t + (s - i.height * k) / 2, i.width * k, i.height * k); x.restore();
  box(x, l, t, s, s, { r, stroke: LINE });
}
async function pills(x, m, a, cx, cy, h, max, fromRight = false) {
  const count = (FORMS[m.form].count || m.form === 'qatre' || m.form === 'inhaler') && a <= 6;
  const list = count ? [...Array(Math.floor(a)).fill(m.form), ...(a % 1 >= 0.5 ? [m.form === 'goli' ? 'aadhi' : m.form] : [])] : [m.form];
  const s = Math.min(h, max / list.length - 6); let px = fromRight ? cx - s / 2 : cx + ((list.length - 1) * (s + 6)) / 2;
  for (const f of list) { await pic(x, f, px, cy, s, INK, m.look); px -= s + 6; }
}
async function foodPic(x, f, cx, cy, h, max = h) {
  await pic(x, f, cx, cy - h * 0.13, h * 0.7);
  text(x, f === 'koi' ? 'کوئی شرط نہیں' : FOODS[f].name, cx, cy + h * 0.38, h * 0.17, { max });
}
const amount = (m, slot, p) => (slot === 'prn' ? m.prn : dosesOf(m, p)[slot]);
const shown = (meds) => meds.filter((m) => isActive(m));
const isDemo = (meds) => meds.some((m) => m.demo);
function demoMark(x, w, h) {
  x.save(); x.translate(w / 2, h / 2); x.rotate(-0.4); x.globalAlpha = 0.13; text(x, 'Demo', 0, 0, Math.min(w, h) * 0.3, { color: RED, dir: 'ltr' }); x.restore();
  box(x, 30, 30, 190, 84, { r: 16, fill: RED }); text(x, 'Demo', 125, 72, 44, { color: '#fff', dir: 'ltr' });
}

/** Ginti aur us ka lafz. Urdu mein number daayen, English mein number baayen, dono mein "1 goli" hi parha jaye. */
function amountText(x, m, a, right, cy, size, unitSize, max) {
  const num = numText(a); const unit = unitText(m, a); const gap = 18;
  if (isEn()) { const w = Math.min(text(x, unit, right, cy, unitSize, { align: 'right', max: max * 0.6 }), max * 0.6); return w + gap + text(x, num, right - w - gap, cy, size, { align: 'right', dir: 'ltr' }); }
  const w = text(x, num, right, cy, size, { align: 'right', dir: 'ltr' });
  return w + gap + Math.min(text(x, unit, right - w - gap, cy, unitSize, { align: 'right', max: max - w - gap }), max - w - gap);
}
async function medRow(x, m, slot, p, l, t, w, h) {
  const s = h - 40; const a = amount(m, slot, p); const right = l + w - 20;
  await photo(x, m, right - s, t + 20, s);
  const foodW = Math.min(190, w * 0.2); await foodPic(x, m.food, l + 14 + foodW / 2, t + h / 2, h * 0.86, foodW);
  const midR = right - s - 26; const midL = l + foodW + 34; const mw = midR - midL;
  amountText(x, m, a, midR, t + h * 0.27, h * 0.36, h * 0.17, mw);
  await pills(x, m, a, midR, t + h * 0.59, h * 0.26, mw, true);
  if (m.name) text(x, m.name, midR, t + h * 0.86, h * 0.14, { color: SOFT, max: mw, align: 'right' });
  mark(x, m, right - s, t + 20);
}
function mark(x, m, l, t) { const k = tagOf(m); if (!k) return; box(x, l, t, 100, 58, { r: 14, fill: k === 'nayi' ? GREEN : '#FFC93C' }); text(x, k === 'nayi' ? 'نئی' : 'بدلی', l + 50, t + 28, 28, { color: k === 'nayi' ? '#fff' : INK }); }
const groups = (meds, p) => slotsOf(p).map((s) => ({ s, list: shown(meds).filter((m) => onCard(m, s, p)) })).filter((g) => g.list.length);
const prnOf = (meds) => shown(meds).filter((m) => m.freq === 'prn');
const FOOT = 'شک ہو تو ڈاکٹر یا فارماسسٹ سے پوچھیں';

/** Phone aur WhatsApp ka card: oopar se neeche. */
export async function phoneCard(meds, p, { name = true, room = 0 } = {}) {
  await ready();
  const g = groups(meds, p); const prn = prnOf(meds); const W = 1080; const HH = room ? 96 : 110; const GAP = room ? 50 : 66;
  const rows = g.reduce((a, x) => a + x.list.length, 0) + prn.length;
  const RH = room ? Math.max(130, Math.min(270, (room - (g.length + (prn.length ? 1 : 0)) * (HH + GAP)) / rows)) : 270; // wallpaper par sab dawaiyan samani hain
  const H = 190 + g.reduce((a, x) => a + HH + x.list.length * RH + GAP, 0) + (prn.length ? HH + prn.length * RH + 40 : 0) + 110;
  const { c, x } = sheet(W, H);
  text(x, name && !isDemo(meds) ? p.name : 'پرائیویٹ ڈاکٹر', W / 2, 74, 62, { max: 620 });
  const d = urduDate(dateStr(new Date())); text(x, `${d.day} ${tr(d.month)} ${d.year}`, W / 2, 150, 32, { color: SOFT, bold: false });
  let y = 190;
  for (const [i, { s, list }] of g.entries()) {
    const S = SLOTS[s]; const h = HH + list.length * RH;
    x.save(); x.beginPath(); x.roundRect(40, y, W - 80, h, 34); x.clip(); x.fillStyle = S.bg; x.fillRect(40, y, W - 80, HH); x.restore();
    await pic(x, S.icon, W - 110, y + HH / 2, 76, S.ink); text(x, S.name, W - 180, y + HH / 2, 60, { color: S.ink, align: 'right' });
    const t = p.times?.[s]?.t; if (t) text(x, clock12h(t), 90, y + HH / 2, 48, { color: S.ink, align: 'left', dir: 'ltr' });
    for (const [k, m] of list.entries()) { const t2 = y + HH + k * RH; if (k) { x.fillStyle = LINE; x.fillRect(60, t2, W - 120, 3); } await medRow(x, m, s, p, 40, t2, W - 80, RH); }
    box(x, 40, y, W - 80, h, { r: 34, stroke: S.bg, lw: 7 }); y += h;
    if (i < g.length - 1) arrow(x, W / 2, y + GAP / 2, 'down');
    y += GAP;
  }
  if (prn.length) { await prnBox(x, prn, p, 40, y - 20, W - 80, HH, RH); }
  text(x, FOOT, W / 2, H - 52, 32, { color: SOFT });
  if (isDemo(meds)) demoMark(x, W, H);
  return c;
}
const clock12h = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')}`; };
function arrow(x, cx, cy, dir) {
  x.save(); x.translate(cx, cy); if (dir === 'left') x.rotate(Math.PI / 2); if (dir === 'right') x.rotate(-Math.PI / 2);
  x.strokeStyle = INK; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(0, -20); x.lineTo(0, 18); x.moveTo(-17, 2); x.lineTo(0, 20); x.lineTo(17, 2); x.stroke(); x.restore();
}
async function prnBox(x, prn, p, l, y, w, HH, RH) {
  box(x, l, y, w, HH + prn.length * RH, { r: 34, stroke: SOFT, lw: 5, dash: [18, 12] });
  text(x, 'صرف ضرورت پڑنے پر', l + w / 2, y + HH / 2, 46, { max: w - 80 });
  for (const [k, m] of prn.entries()) await medRow(x, m, 'prn', p, l, y + HH + k * RH, w, RH);
}

/** Print ka card: A4 leta hua, daayen se baayen. Dawaiyan zyada hon to agla safha. */
export async function printCards(meds, p) {
  await ready();
  const g = groups(meds, p); const prn = prnOf(meds); const W = 2480; const H = 1754; const out = [];
  const cols = Math.max(g.length, 1); const gap = 80; const cw = Math.min((W - 120 - gap * (cols - 1)) / cols, 1000);
  const PRN_H = prn.length ? 330 : 0; const top = 190; const room = H - top - PRN_H - 110; const HH = 120; const per = Math.max(1, Math.min(4, Math.max(...g.map((q) => q.list.length), 1)));
  const RH = Math.min((room - HH) / per, 430);
  const pages = Math.max(1, ...g.map((q) => Math.ceil(q.list.length / per)), Math.ceil(prn.length / 3));
  for (let n = 0; n < pages; n++) {
    const { c, x } = sheet(W, H);
    text(x, isDemo(meds) ? 'نمونہ کارڈ' : p.name, W - 70, 88, 72, { align: 'right', max: 1200 });
    const d = urduDate(dateStr(new Date())); text(x, `${d.day} ${tr(d.month)} ${d.year}${pages > 1 ? `   (${n + 1}/${pages})` : ''}`, isDemo(meds) ? 260 : 70, 88, 42, { align: 'left', color: SOFT });
    let r = W - (W - (cols * cw + (cols - 1) * gap)) / 2;
    for (const [i, { s, list }] of g.entries()) {
      const S = SLOTS[s]; const l = isEn() ? W - r : r - cw; const R = l + cw; const part = list.slice(n * per, (n + 1) * per);
      x.save(); x.beginPath(); x.roundRect(l, top, cw, room, 34); x.clip(); x.fillStyle = S.bg; x.fillRect(l, top, cw, HH); x.restore();
      await pic(x, S.icon, R - 70, top + HH / 2, 84, S.ink); const t = p.times?.[s]?.t; text(x, S.name, R - 135, top + HH / 2, 64, { color: S.ink, align: 'right', max: cw - (t ? 320 : 170) });
      if (t) text(x, clock12h(t), l + 40, top + HH / 2, 48, { color: S.ink, align: 'left', dir: 'ltr' });
      for (const [k, m] of part.entries()) { const y = top + HH + k * RH; if (k) { x.fillStyle = LINE; x.fillRect(l + 20, y, cw - 40, 3); } await tallMed(x, m, s, p, l, y, cw, RH); }
      box(x, l, top, cw, room, { r: 34, stroke: S.bg, lw: 7 });
      if (i < g.length - 1) arrow(x, isEn() ? R + gap / 2 : l - gap / 2, top + room / 2, isEn() ? 'right' : 'left');
      r -= cw + gap;
    }
    if (prn.length) {
      const y = H - PRN_H - 90; box(x, 60, y, W - 120, PRN_H - 20, { r: 34, stroke: SOFT, lw: 5, dash: [18, 12] });
      text(x, 'صرف ضرورت پڑنے پر', W - 100, y + 46, 40, { align: 'right' });
      const part = prn.slice(n * 3, n * 3 + 3); const w = (W - 160) / 3;
      for (const [k, m] of part.entries()) await medRow(x, m, 'prn', p, W - 80 - (k + 1) * w, y + 76, w, 230);
    }
    text(x, FOOT, W / 2, H - 50, 34, { color: SOFT });
    if (isDemo(meds)) demoMark(x, W, H);
    out.push(c);
  }
  return out;
}
/** Tang khane ke liye: photo aur khana oopar, ginti neeche. */
async function tallMed(x, m, s, p, l, t, w, h) {
  if (w > 760) return medRow(x, m, s, p, l, t, w, Math.min(h, 300));
  const a = amount(m, s, p); const ph = Math.min(h * 0.56, w * 0.5); const r = l + w - 24;
  await photo(x, m, r - ph, t + 18, ph); await foodPic(x, m.food, l + (w - ph - 24) / 2, t + 18 + ph / 2, ph, w - ph - 50); mark(x, m, r - ph, t + 18);
  const cy = t + 18 + ph + (h - ph - 18) * (m.name ? 0.36 : 0.5); const z = Math.min((h - ph) * 0.46, 110);
  const left = w - amountText(x, m, a, r, cy, z, z * 0.44, w * 0.66) - 64; await pills(x, m, a, l + 20 + left / 2, cy, z * 0.8, left);
  if (m.name) text(x, m.name, l + w / 2, t + h - (h - ph) * 0.17, Math.min((h - ph) * 0.2, 40), { color: SOFT, max: w - 40 });
}

/** Dabbon ke sticker: A4 par 3 x 8. Har waqt ka alag label. */
export async function stickers(meds, p) {
  await ready();
  const list = [...groups(meds, p).flatMap(({ s, list: l }) => l.map((m) => [m, s])), ...prnOf(meds).map((m) => [m, 'prn'])];
  const W = 1654; const H = 2339; const cw = 510; const ch = 270; const out = [];
  for (let n = 0; n < Math.max(1, Math.ceil(list.length / 24)); n++) {
    const { c, x } = sheet(W, H);
    for (const [k, [m, s]] of list.slice(n * 24, (n + 1) * 24).entries()) {
      const l = W - 62 - ((k % 3) + 1) * cw; const t = 70 + Math.floor(k / 3) * ch; const a = amount(m, s, p); const S = SLOTS[s] ?? { bg: '#EDF1EF', ink: INK, name: 'ضرورت پر', icon: 'sawal' };
      box(x, l, t, cw, ch, { r: 0, stroke: '#8CA097', lw: 2, dash: [12, 9] });
      box(x, l + cw - 150, t + 14, 136, ch - 28, { r: 20, fill: S.bg }); await pic(x, S.icon, l + cw - 82, t + 92, 92, S.ink); text(x, S.name, l + cw - 82, t + 194, 40, { color: S.ink, max: 124 });
      await foodPic(x, m.food, l + 78, t + ch / 2, 210, 136);
      const cx = l + 250; text(x, numText(a), cx + 6, t + 74, 88, { dir: 'ltr' }); text(x, unitText(m, a), cx, t + 142, 26, { max: 190 }); await pills(x, m, a, cx, t + 196, 40, 190);
      if (m.name) text(x, m.name, cx, t + 242, 24, { color: SOFT, max: 200 });
    }
    if (isDemo(meds)) demoMark(x, W, H);
    out.push(c);
  }
  return out;
}

/** Lock screen: oopar ghari ki jagah khali, mareez ka naam nahi. */
export async function wallpaper(meds, p) {
  const card = await phoneCard(meds, p, { name: false, room: 1400 }); const { c, x, w, h } = sheet(1080, 2340);
  x.fillStyle = '#E3F0EA'; x.fillRect(0, 0, w, h);
  const cut = 190; const src = card.height - cut - 110; const room = h - 740 - 170; const k = Math.min(1, room / src); const dw = 1080 * k;
  const top = 740 + (room - src * k) / 2;
  box(x, (w - dw) / 2 + 10, top - 26, dw - 20, src * k + 32, { r: 40, fill: '#fff' });
  x.drawImage(card, 0, cut, 1080, src, (w - dw) / 2, top, dw, src * k);
  if (isDemo(meds)) demoMark(x, w, h * 1.3);
  return c;
}

/** Doctor ke liye ek safha: sab dawaiyan, 30 din, takleef, BP aur sugar, 4 sawal. */
export async function doctorSheet(meds, p, { logs, bp, sugar, pains }) {
  await ready();
  const W = 1654; const { c, x } = sheet(W, 5200); let y = 90; const R = W - 80; const L = 80;
  const head = (t) => { y += 22; x.fillStyle = GREEN; x.fillRect(L, y, W - 160, 76); text(x, t, R - 24, y + 38, 30, { color: '#fff', align: 'right' }); y += 104; };
  text(x, p.name, R, y, 62, { align: 'right', max: 900 }); const d = urduDate(dateStr(new Date())); text(x, `${d.day} ${tr(d.month)} ${d.year}`, L, y, 34, { align: 'left', color: SOFT }); y += 70;
  const info = [p.blood && `Blood group: ${p.blood}`, p.allergy && `Allergy: ${p.allergy}`].filter(Boolean).join('    '); if (info) { text(x, info, R, y, 32, { align: 'right', color: RED, max: W - 160, dir: 'ltr' }); y += 40; }
  const live = shown(meds); head(`سب دوائیں (${live.length})`);
  for (const m of live) {
    await photo(x, m, R - 92, y - 8, 92, 14);
    text(x, m.name || FORMS[m.form].name, R - 112, y + 20, 32, { align: 'right', max: 560 });
    const ds = m.freq === 'prn' ? `${tr('ضرورت پر')} ${numText(m.prn)}` : slotsOf(p).filter((s) => dosesOf(m, p)[s] > 0).map((s) => `${tr(SLOTS[s].name)} ${numText(dosesOf(m, p)[s])}`).join(isEn() ? ', ' : '، ');
    text(x, `${ds} ${unitText(m, 1)}${isEn() ? ', ' : '، '}${tr(FOODS[m.food].name)}`, R - 112, y + 68, 27, { align: 'right', bold: false, max: 760 });
    text(x, [m.doctor, m.purpose.map((k) => tr(PURPOSES[k])).join(isEn() ? ', ' : '، '), m.days ? `${tr('آخری دن')} ${lastDay(m)}` : tr('ہمیشہ')].filter(Boolean).join('   '), L, y + 44, 26, { align: 'left', color: SOFT, max: 560 });
    y += 112;
  }
  head('پچھلے 30 دن: کتنی خوراکیں لی گئیں');
  const today = medDay(); const cw = (W - 160) / 30;
  for (let i = 0; i < 30; i++) {
    const day = addDays(today, i - 29); let due = 0; let took = 0;
    for (const m of meds) if (runsOn(m, day)) for (const s of slotsOf(p)) if (dosesOf(m, p)[s] > 0) { const log = logs.get(logId(day, s, m.id)); const st = doseState({ log, med: m, slot: s, day, patient: p }); if (st === 'li') { due++; took++; } else if (st === 'chhooti') due++; }
    const l = R - (i + 1) * cw; box(x, l + 3, y, cw - 6, 120, { r: 8, stroke: LINE, lw: 2 });
    if (due) { const hh = 116 * (took / due); x.fillStyle = GREEN; x.fillRect(l + 5, y + 118 - hh, cw - 10, hh); text(x, `${took}/${due}`, l + cw / 2, y + 142, 17, { bold: false, dir: 'ltr' }); }
    text(x, Number(day.slice(8)), l + cw / 2, y + 172, 20, { color: SOFT, dir: 'ltr' });
  }
  y += 200;
  const read = (t, list, f) => { head(t); if (!list.length) { text(x, 'کچھ درج نہیں', R, y + 6, 28, { align: 'right', color: SOFT, bold: false }); y += 50; return; } const w = (W - 160) / 4; list.slice(0, 8).forEach((r, i) => { const q = new Date(r.at); const cx = R - (i % 4) * w; const cy = y + Math.floor(i / 4) * 66; text(x, f(r), cx, cy + 10, 32, { align: 'right', dir: 'ltr' }); text(x, `${q.getDate()}/${q.getMonth() + 1} ${clock(r.at)}`, cx - 190, cy + 10, 22, { align: 'right', color: SOFT, dir: 'ltr', bold: false }); }); y += Math.ceil(Math.min(list.length, 8) / 4) * 66; };
  read('بی پی (mmHg)', bp, (r) => `${r.up}/${r.down}`); read('شوگر (mg/dL)', sugar, (r) => `${r.v}`);
  head('تکلیف');
  if (!pains.length) { text(x, 'کچھ درج نہیں', R, y + 6, 28, { align: 'right', color: SOFT, bold: false }); y += 50; }
  for (const q of pains.slice(0, 6)) for (const [i, l] of wrap(x, `${i0(q)} ${q.text || '(آواز میں ریکارڈ ہے، فون پر سنیں)'}`, 28, W - 200).entries()) { text(x, l, R - (i ? 30 : 0), y + 8, 28, { align: 'right', bold: false }); y += 58; }
  head('ڈاکٹر سے پوچھیں');
  for (const [i, q] of QUESTIONS.entries()) { text(x, `${i + 1}. ${tr(q)}`, R, y + 12, 32, { align: 'right' }); x.fillStyle = LINE; x.fillRect(L, y + 82, W - 160, 3); y += 108; }
  // Hamesha ek hi safha: zyada ho to poora safha chhota karke A4 mein.
  const A = 2339; const page = sheet(W, A); const k = Math.min(1, (A - 20) / (y + 30)); page.x.drawImage(c, 0, 0, W, y + 30, (W - W * k) / 2, 0, W * k, (y + 30) * k);
  if (isDemo(meds)) demoMark(page.x, W, A);
  return page.c;
}
const i0 = (q) => { const d = new Date(q.at); return `(${d.getDate()}/${d.getMonth() + 1})`; };
export const QUESTIONS = ['یہ دوا کس لیے ہے؟', 'کب تک لینی ہے؟', 'کیا اب بھی ضروری ہے؟', 'تکلیف ہو تو کیا کریں؟'];

export async function bloodCard({ group, place, units, phone, when }) {
  await ready(); const { c, x, w } = sheet(1080, 1080);
  x.fillStyle = RED; x.fillRect(0, 0, w, 330); text(x, 'خون کی ضرورت ہے', w / 2, 165, 88, { color: '#fff' });
  await pic(x, 'khoon', 850, 500, 230); text(x, group, 460, 500, 210, { dir: 'ltr', color: RED });
  [['ہسپتال', place], ['بوتلیں', units], ['کب تک', when], ['فون', phone]].filter(([, v]) => v).forEach(([k, v], i) => { const y = 700 + i * 88; text(x, k, 1010, y, 40, { align: 'right', color: SOFT }); text(x, k === 'فون' ? `\u2066${v}\u2069` : v, 800, y, 48, { align: 'right', max: 740 }); });
  return c;
}
export async function qrCanvas(qrcode, url, label) {
  await ready(); const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); const s = Math.max(4, Math.floor(860 / (n + 8))); const size = s * (n + 8);
  const { c, x } = sheet(size, size + 110); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * s, (r + 4) * s, s, s);
  text(x, label, size / 2, size + 40, 40, { max: size - 40 });
  return c;
}
export const toBlob = (c, type = 'image/png') => new Promise((ok) => c.toBlob(ok, type, 0.92));
export async function print(canvases, landscape) {
  const paper = document.getElementById('paper'); paper.textContent = '';
  const style = document.getElementById('page-size') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'page-size' }));
  style.textContent = `@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:0}`;
  for (const c of canvases) { const i = new Image(); i.alt = ''; i.src = URL.createObjectURL(await toBlob(c)); paper.append(i); await i.decode().catch(() => {}); }
  window.print();
}
export const usedSlots = (meds, p) => groups(meds, p).map((g) => g.s);
export { DAY_SLOTS };
