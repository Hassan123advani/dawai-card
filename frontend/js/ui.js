// Screen ke purze: mehfooz HTML, nishan, chhota paigham, sawal, photo.
import * as db from './db.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { DAY_SLOTS, FOODS, FORMS, SLOTS, clock12, dosesOf, numText, tagOf, unitText, urduDate } from './core.js';
import * as voice from './voice.js';

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const out = (v) => (v === null || v === undefined || v === false || v === true ? '' : Array.isArray(v) ? v.map(out).join('') : v instanceof Safe ? v.s : esc(v));
export const html = (parts, ...vals) => new Safe(parts.reduce((a, p, i) => a + p + (i < vals.length ? out(vals[i]) : ''), ''));
export const ic = (name, cls = '') => raw(icon(name, name === 'aage' || name === 'peeche' ? `${cls} flip` : cls)); // teer zuban ke rukh ke saath mure
const plain = (v) => out(v).replace(/<[^>]*>/g, '');
export const n = (v) => html`<bdi class="num">${v}</bdi>`;
export const day = (s) => { const d = urduDate(s); return html`<span class="dt">${n(d.day)} ${d.month}</span>`; };
export const fullDay = (s) => { const d = urduDate(s); return html`<span class="dt">${d.weekday}، ${n(d.day)} ${d.month} ${n(d.year)}</span>`; };
export const time = (t) => n(clock12(t));
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* button: icon + lafz, hamesha saath */
export const btn = (act, label, { icon: i, cls = '', data = {}, off = false, say } = {}) => html`<button type="button" class="btn ${cls}" data-act="${act}" ${raw(Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' '))} ${say ? raw(`data-say="${esc(say)}"`) : ''} ${raw(off ? 'disabled' : '')}>${i ? ic(i) : ''}<span>${label}</span></button>`;
export const link = (href, label, { icon: i, cls = '', ext = true } = {}) => html`<a class="btn ${cls}" href="${href}" ${raw(ext ? 'target="_blank" rel="noopener"' : '')}>${i ? ic(i) : ''}<span>${label}</span></a>`;
export const door = (href, i, title, note = '', cls = '') => html`<a class="door ${cls}" href="${href}" data-say="${plain(title)}"><span class="door-ic">${ic(i)}</span><span class="door-t"><b>${title}</b>${note ? html`<small>${note}</small>` : ''}</span></a>`;
export const note = (kind, body, i) => html`<div class="note ${kind}">${ic(i ?? (kind === 'bad' ? 'khatra' : 'dhaal'))}<div>${body}</div></div>`;
export const field = (name, label, value = '', attrs = 'type="text"', hint = '') => html`<label class="field"><span>${label}</span><input name="${name}" value="${value ?? ''}" ${raw(attrs)} autocomplete="off">${hint ? html`<small>${hint}</small>` : ''}</label>`;
/** Ek chunna ya kai chunna. Rang ke saath tick aur aria bhi. */
export const choice = (act, options, picked, { cls = '', many = false } = {}) => html`<div class="choices ${cls}" role="${many ? 'group' : 'radiogroup'}">${options.map((o) => { const on = many ? picked.includes(o.v) : picked === o.v; return html`<button type="button" class="pick ${on ? 'on' : ''}" role="${many ? 'checkbox' : 'radio'}" aria-checked="${String(on)}" data-act="${act}" data-v="${o.v}" data-say="${plain(o.t)}" ${o.style ? raw(`style="${esc(o.style)}"`) : ''}>${o.i ? ic(o.i) : ''}<span>${o.t}</span>${on ? ic('tick', 'mark') : ''}</button>`; })}</div>`;
export const empty = (i, title, text, action = '') => html`<div class="empty">${ic(i)}<h2>${title}</h2><p>${text}</p>${action}</div>`;

/* dawai ki tasveeren */
export const slotVars = (s) => raw(`style="--c:${SLOTS[s].bg};--i:${SLOTS[s].ink}"`);
export const slotHead = (s, extra = '') => html`<div class="slot-h" ${slotVars(s)}>${ic(SLOTS[s].icon)}<b>${SLOTS[s].name}</b>${extra}</div>`;
export const photo = (id, med, cls = '') => (id ? html`<img class="ph ${cls}" data-blob="${id}" alt="${med?.name ? `${med.name} کی تصویر` : 'دوا کی تصویر'}">` : html`<span class="ph none ${cls}" ${med?.look ? raw(`style="--med:${med.look}"`) : ''}>${ic(med?.form ?? 'dabba')}</span>`);
export const mainPhoto = (m, cls) => photo(m.box ?? m.pill, m, cls);
/** Utni hi goliyan jitni leni hain. Ginti wali cheez ke liye tasveeren, warna ek tasveer. */
export function pills(m, amount) {
  if (!(FORMS[m.form].count || m.form === 'qatre' || m.form === 'inhaler') || amount > 6) return html`<span class="pills" ${m.look ? raw(`style="--med:${m.look}"`) : ''}>${ic(m.form)}</span>`;
  const whole = Math.floor(amount); const half = amount % 1 >= 0.5;
  return html`<span class="pills" ${m.look ? raw(`style="--med:${m.look}"`) : ''}>${Array.from({ length: whole }, () => ic(m.form))}${half ? ic(m.form === 'goli' ? 'aadhi' : m.form, 'half') : ''}</span>`;
}
export const food = (f, cls = '') => html`<span class="food ${cls}">${ic(f)}<small>${FOODS[f].name}</small></span>`;
export const amountOf = (m, slot, p) => (slot === 'prn' ? m.prn : dosesOf(m, p)[slot]);
export const tag = (m) => { const t = tagOf(m); return t ? html`<span class="tag ${t}">${t === 'nayi' ? 'نئی' : 'بدلی'}</span>` : ''; };
export const medName = (m) => (m.name ? html`<bdi>${m.name}</bdi>` : '');
export function medRow(m, slot, p, extra = '') {
  const a = amountOf(m, slot, p);
  return html`<li class="med" data-key="${slot}|${m.id}">
    ${mainPhoto(m, 'big')}
    <div class="med-in"><div class="dose">${n(numText(a))}<span>${unitText(m, a)}</span>${pills(m, a)}</div>${medName(m) ? html`<div class="med-n">${medName(m)}</div>` : ''}${tag(m)}</div>
    ${food(m.food)}<div class="med-x">${extra}</div></li>`;
}
export const band = () => html`<div class="band" aria-hidden="true">${DAY_SLOTS.map((s) => html`<i ${slotVars(s)}>${ic(SLOTS[s].icon)}</i>`)}</div>`;

/** Photo aur awaaz IndexedDB se aati hain, is liye HTML ke baad lagti hain. */
export async function hydrate(el) {
  await Promise.all($$('img[data-blob]', el).map(async (img) => { const u = await db.url(img.dataset.blob); if (u) img.src = u; else img.replaceWith(Object.assign(document.createElement('span'), { className: `${img.className} none`, innerHTML: icon('dabba') })); }));
}

/* chhota paigham, "Wapas layein" ke saath */
let toastTimer; let toastAt = 0;
export function toast(text, { undo, seconds = undo ? 10 : 4, kind = 'ok' } = {}) {
  const t = $('#toast'); clearTimeout(toastTimer);
  t.className = `show ${kind}`; toastAt = Date.now();
  t.innerHTML = String(html`${ic(kind === 'bad' ? 'khatra' : 'tick')}<span>${text}</span>${undo ? html`<button type="button">${ic('wapas')}<span>واپس لائیں</span></button>` : ''}`);
  if (undo) $('button', t).onclick = () => { hideToast(); undo(); };
  toastTimer = setTimeout(hideToast, seconds * 1000);
}
/** Nayi screen par purana paigham na rahe. Wapas layein wala rehta hai. */
export const staleToast = () => { if (Date.now() - toastAt > 700 && !$('#toast button')) hideToast(); };
export function hideToast() { clearTimeout(toastTimer); const t = $('#toast'); t.className = ''; t.textContent = ''; }

/* sawal: button par wohi likha ho jo hoga */
let closeLayer = null;
export function ask({ title, text = '', yes, no = 'رہنے دیں', bad = false, i, body = '' }) {
  return new Promise((ok) => {
    const layer = $('#layer'); const back = document.activeElement;
    layer.innerHTML = String(html`<div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="ask-t"><div class="sheet-in">${i ? ic(i, 'sheet-ic') : ''}<h2 id="ask-t">${title}</h2>${text ? html`<p>${text}</p>` : ''}${body}<div class="sheet-b">${yes ? html`<button type="button" class="btn main ${bad ? 'red' : ''}" data-r="1"><span>${yes}</span></button>` : ''}<button type="button" class="btn" data-r="0"><span>${no}</span></button></div></div></div>`);
    document.body.classList.add('layered'); $('#app').inert = true;
    const end = (r) => { layer.innerHTML = ''; document.body.classList.remove('layered'); $('#app').inert = false; document.removeEventListener('keydown', key); closeLayer = null; back?.focus?.(); ok(r); };
    const key = (e) => { if (e.key === 'Escape') end(false); };
    closeLayer = () => end(false);
    document.addEventListener('keydown', key);
    layer.onclick = (e) => { const b = e.target.closest('[data-r]'); if (b) end(b.dataset.r === '1' ? layerValue(layer) : b.dataset.r === '0' ? false : b.dataset.r); };
    $('[data-r]', layer).focus();
  });
}
const layerValue = (layer) => { const f = $$('input,select,textarea', layer); return f.length ? Object.fromEntries(f.map((x) => [x.name, x.value])) : true; };
export const dismissLayer = () => { if (!closeLayer) return false; closeLayer(); return true; };

/* photo: camera ya gallery, 800px tak chhoti */
export function pickFile(accept, capture) {
  return new Promise((ok) => {
    const f = Object.assign(document.createElement('input'), { type: 'file', accept });
    if (capture) f.setAttribute('capture', 'environment');
    f.onchange = () => ok(f.files[0] ?? null); f.oncancel = () => ok(null); f.click();
  });
}
export async function shrink(file, max = 800) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!img) throw new Error('photo');
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82));
}
export async function takePhoto(capture = true, max = 800) {
  const f = await pickFile('image/*', capture);
  if (!f) return null;
  try { return await db.saveBlob(await shrink(f, max)); } catch { toast('یہ تصویر نہیں کھلی۔ دوبارہ کھینچیں یا دوسری تصویر چنیں۔', { kind: 'bad' }); return null; }
}

/* file bhejna: Web Share, warna download */
export function download(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export const canShare = (blob, name) => { try { return Boolean(navigator.canShare?.({ files: [new File([blob], name, { type: blob.type })] })); } catch { return false; } };
export async function share(blob, name, text) {
  if (canShare(blob, name)) {
    try { await navigator.share({ files: [new File([blob], name, { type: blob.type })], text: t(text) }); return 'sent'; } catch (e) { if (e.name === 'AbortError') return 'closed'; }
  }
  download(blob, name);
  toast('تصویر ڈاؤن لوڈ ہو گئی۔ اب واٹس ایپ کھول کر یہ تصویر بھیجیں۔', { seconds: 7 });
  return 'saved';
}
export const wa = (text, phone = '') => `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '92')}?text=${encodeURIComponent(t(text))}`;
export const maps = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/** Lafz bolo. Awaaz na ho to lafz bari likhai mein dikhao. */
export async function speak(x) {
  const item = typeof x === 'string' ? { text: x } : x;
  const ok = await voice.say(item);
  if (!ok && item.loud) toast('اس فون میں اردو آواز نہیں ہے۔ اپنی آواز ریکارڈ کریں تو وہی بولے گی۔', { kind: 'bad', seconds: 7 });
  return ok;
}
