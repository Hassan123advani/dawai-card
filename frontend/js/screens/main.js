// Home, mere cards, mareez ka card, aaj ki dawai, mareez mode, madad.
import * as db from '../db.js';
import * as draw from '../draw.js';
import * as voice from '../voice.js';
import { FOODS, FORMS, REASONS, SLOTS, TIPS, clock, currentSlot, daysLeft, doseWords, isActive, isDone, isExpired, isLow, lastDay, medDay, numText, onCard, sentence, slotsOf, unitText } from '../core.js';
import { back, go, refresh, render, screen, talk } from '../app-core.js';
import { lastPrn, lines, pending, reason, speakLines, state, take, untake } from '../doses.js';
import { $, amountOf, ask, band, btn, day, door, empty, food, html, ic, link, mainPhoto, medName, medRow, n, note, pills, raw, share, slotHead, slotVars, speak, tag, time, toast } from '../ui.js';
import { newCard, openDraft, resume } from './form.js';

const find = (pid) => (pid === 'demo' ? { p: db.demoPatient(), meds: db.demoMeds() } : { p: db.patient(pid), meds: db.medsOf(pid) });
export const lastPatient = () => db.patient(db.get('last')) ?? db.data.patients.at(-1) ?? null;

screen('home', () => {
  const d = openDraft();
  if (!db.get('loginseen') && !db.data.patients.length && !d) { go('login', true); return null; } // sirf pehli dafa
  return {
    title: 'پرائیویٹ ڈاکٹر',
    help: 'یہ ایپ دوا کی پرچی کو تصویر اور آواز والے کارڈ میں بدلتی ہے۔ نیا کارڈ بنانے کے لیے سب سے بڑا ہرا بٹن دبائیں۔',
    p: ['Visibility: 3 darwaze, sab se zaroori sab se oopar', 'Visual hierarchy: Card banayein sab se bara', 'Simplicity: sirf 3 kaam', 'Consistency: chaar waqt ke chaar rang yahin se shuru'],
    body: html`<div class="home">
      <section class="hero"><div data-p="Consistency: din ke chaar rang">${band()}</div><h2>کون سی دوا، کب، کتنی</h2>
        <div class="pair"><p>${ic('kaghaz')}<span>مسئلہ: انگریزی پرچی پڑھی نہیں جاتی۔</span></p><p>${ic('sunein')}<span>حل: تصویر اور آواز والا کارڈ، جو بغیر پڑھے سمجھ آئے۔</span></p></div></section>
      <nav class="doors" data-p="Visual hierarchy + Affordance: sab se zaroori darwaza sab se bara">
        <button type="button" class="door first" data-act="naya"><span class="door-ic">${ic('camera')}</span><span class="door-t"><b>کارڈ بنائیں</b><small>دوا کی تصویر سے شروع کریں</small></span></button>
        ${d ? html`<button type="button" class="door" data-act="jari"><span class="door-ic">${ic('qalam')}</span><span class="door-t"><b>ادھورا کارڈ پورا کریں</b><small>${d.name || 'نام ابھی نہیں لکھا'}</small></span></button>` : ''}
        ${door('#/mere', 'card', 'میرے کارڈ', db.data.patients.length ? html`${n(db.data.patients.length)} مریض` : 'ابھی کوئی کارڈ نہیں')}
        ${door('#/sahoolat', 'setting', 'اور سہولتیں', 'یاد دہانی، حفاظت، ڈاکٹر، پرنٹ، گھر کی صحت')}</nav>
      <section class="full"><h2>تین قدم میں کارڈ تیار</h2><ol class="three"><li><div class="pic">${ic('camera')}</div>${n(1)} تصویر کھینچیں</li><li><div class="pic">${ic('tick')}</div>${n(2)} پرچی سے ملائیں</li><li><div class="pic">${ic('card')}</div>${n(3)} کارڈ مریض کو دیں</li></ol></section>
      <section class="full"><h2>ایسا کارڈ بنے گا</h2>${cardBody(db.demoMeds().slice(0, 2), db.demoPatient())}<div style="height:16px"></div>${link('#/card/demo', 'پورا نمونہ دیکھیں', { icon: 'card', ext: false, cls: 'wide' })}</section>
      <p class="full"><small>یہ ایپ ڈاکٹر نہیں ہے۔ دوا، مقدار اور وقت وہی لکھیں جو ڈاکٹر نے بتایا۔ آپ کا سارا ڈیٹا اسی فون میں رہتا ہے۔</small></p></div>`,
    on: { naya: () => newCard(), jari: () => resume() },
  };
});

/* ---------- mere cards ---------- */
screen('mere', () => ({
  title: 'میرے کارڈ', help: 'جس مریض کا کارڈ دیکھنا ہے اس کے نام پر دبائیں۔',
  p: ['Error prevention: delete ke baad 10 second tak Wapas layein', 'Consistency: har card ek hi andaz mein'],
  body: db.data.patients.length ? html`<ul class="list">${db.data.patients.map((p) => { const ms = db.medsOf(p.id).filter((m) => isActive(m)); return html`<li class="item"><a class="door" style="box-shadow:none;border:0;padding:0" href="#/card/${p.id}"><span class="door-ic">${ic('mareez')}</span><span class="door-t"><b>${p.name}</b><small>${n(ms.length)} دوائیں ${ms.some((m) => isExpired(m)) ? html`<span class="tag bad">ایکسپائر</span>` : ''}</small></span></a>
      <div class="row wide">${link(`#/card/${p.id}`, 'دیکھیں', { icon: 'card', ext: false, cls: 'mini' })}${link(`#/badlo/${p.id}`, 'بدلیں', { icon: 'qalam', ext: false, cls: 'mini' })}${btn('mitao', 'مٹائیں', { icon: 'mitao', cls: 'mini red', data: { id: p.id } })}</div></li>`; })}</ul>`
    : empty('card', 'ابھی کوئی کارڈ نہیں', 'پہلا کارڈ بنانے میں تقریباً 2 منٹ لگتے ہیں۔'),
  foot: btn('naya', 'کارڈ بنائیں', { icon: 'jama', cls: 'main big' }),
  on: {
    naya: () => newCard(),
    async mitao({ id }) { const kept = await db.removePatient(id); refresh(); toast(html`${kept.patient.name} کا کارڈ مٹا دیا`, { undo: async () => { await db.restorePatient(kept); refresh(); } }); },
  },
}));

/* ---------- card ---------- */
const alerts = (m, p) => html`${isExpired(m) ? html`<span><span class="tag bad">ایکسپائر</span> فارماسسٹ سے پوچھیں</span>` : ''}${isLow(m, p) ? html`<span class="tag badli">${n(daysLeft(m, p))} دن کی بچی</span>` : ''}${m.tips?.length ? html`${m.tips.map((t) => html`<span style="display:flex;gap:6px;align-items:center">${ic(t)}<small>${TIPS[t]}</small></span>`)}` : ''}`;
export function cardBody(meds, p) {
  const live = meds.filter((m) => isActive(m)); const slots = slotsOf(p).filter((s) => live.some((m) => onCard(m, s, p))); const prn = live.filter((m) => m.freq === 'prn');
  return html`${p.demo ? html`<div class="demo">Demo: یہ نمونہ ہے، اصل دوا نہیں</div><div style="height:12px"></div>` : ''}
    ${slots.map((s, i) => html`${i ? html`<div class="arrow">${ic('aage')}</div>` : ''}<section class="slot" ${slotVars(s)} aria-label="${SLOTS[s].name}">${slotHead(s, p.times?.[s]?.t ? time(p.times[s].t) : '')}<ul>${live.filter((m) => onCard(m, s, p)).map((m) => medRow(m, s, p, alerts(m, p)))}</ul></section>`)}
    ${prn.length ? html`<div style="height:20px"></div><section class="prn"><h3>${ic('sawal')} صرف ضرورت پڑنے پر</h3><ul>${prn.map((m) => { const l = lastPrn(m); return medRow(m, 'prn', p, html`${alerts(m, p)}<small>${l ? html`آخری دفعہ: ${day(l.day)}، ${n(clock(l.at))}` : 'ابھی تک نہیں لی'}</small>`); })}</ul></section>` : ''}`;
}
async function sendCard(p, meds) { return share(await draw.toBlob(await draw.phoneCard(meds, p), 'image/jpeg'), 'private-doctor-card.jpg', 'پرائیویٹ ڈاکٹر'); }
export async function printCard(p, meds) { await draw.print(await draw.printCards(meds, p), true); }

screen('card', async (pid) => {
  const { p, meds } = find(pid); if (!p) { go('mere', true); return null; }
  if (!p.demo && db.get('last') !== pid) await db.set('last', pid);
  const live = meds.filter((m) => isActive(m)); const over = meds.filter((m) => m.status !== 'band' && isDone(m));
  return {
    title: p.demo ? 'نمونہ کارڈ' : p.name, step: 3, help: 'یہ کارڈ ہے۔ سنیں دبائیں تو ہر دوا باری باری بولے گی۔ مریض کو دیں دبائیں تو صرف چار بٹن رہ جائیں گے۔', back: () => (p.demo ? back() : go('mere')),
    p: ['Visual hierarchy: photo aur waqt sab se bare, phir ginti, phir naam', 'Consistency: yehi rang aur nishan print aur sticker par', 'Feedback: bolte waqt wohi dawai roshan', 'Visibility: Nayi / Badli ka nishan 7 din'],
    body: html`${live.length ? cardBody(meds, p) : empty('dabba', 'اس کارڈ میں کوئی چلتی دوا نہیں', 'نئی دوا لکھیں، یا بند دوائیں دیکھیں۔')}
      ${live.length && !p.demo ? btn('dedo', 'مریض کو دیں', { icon: 'mareez', cls: 'big' }) : ''}
      ${over.length ? html`<section class="group"><h2>${ic('tick')} کورس پورا ہو گیا</h2>${note('warn', 'دوبارہ شروع کرنے سے پہلے ڈاکٹر سے پوچھیں۔', 'doctor')}<ul class="list">${over.map((m) => html`<li class="item">${mainPhoto(m, 'sm')}<div><b>${medName(m) || FORMS[m.form].name}</b><br><small>آخری دن: ${day(lastDay(m))}</small></div></li>`)}</ul></section>` : ''}
      ${p.demo ? '' : html`<section class="group"><h2>${ic('setting')} اس کارڈ کے کام</h2><div class="tiles">${door(`#/aaj/${pid}`, 'ghari', 'آج کی دوا', 'لی، چھوٹی، ضرورت والی')}${door(`#/badlo/${pid}`, 'qalam', 'دوا بدلیں یا نئی لکھیں')}${door(`#/waqt/${pid}`, 'calendar', 'یاد دہانی لگائیں')}${door(`#/test/${pid}`, 'sawal', 'سمجھ کا ٹیسٹ', '3 آسان سوال')}${door('#/sahoolat', 'jama', 'اور سہولتیں')}</div></section>`}`,
    foot: live.length ? html`${btn('sunein', 'سنیں', { icon: 'sunein', cls: 'main big' })}<div class="two">${btn('print', 'پرنٹ', { icon: 'print' })}${btn('wa', 'واٹس ایپ', { icon: 'whatsapp' })}</div>` : btn('nayi', 'نئی دوا لکھیں', { icon: 'jama', cls: 'main big' }),
    on: {
      async sunein() { const ok = await speakLines(lines(live, p)); if (!ok) toast('اس فون میں اردو آواز نہیں ہے۔ دوا بدلیں میں جا کر اپنی آواز ریکارڈ کریں، پھر یہی بٹن بولے گا۔', { kind: 'bad', seconds: 9 }); },
      print: () => printCard(p, meds), wa: () => sendCard(p, meds), nayi: () => newCard(pid),
      async dedo() { if (await ask({ i: 'mareez', title: 'فون مریض کو دے رہے ہیں؟', text: 'اب صرف 4 بٹن نظر آئیں گے۔ واپس آنے کے لیے اوپر تالے والا بٹن 3 سیکنڈ دبا کر رکھیں۔', yes: 'مریض کو دیں', no: 'ابھی نہیں' })) { await db.set('mode', pid); go(`mareez/${pid}`); } },
    },
  };
});

/* ---------- mareez mode: sirf 4 button ---------- */
const later = new Map(); let just = null; let turnOf = 0;
export const snoozed = (now = Date.now()) => [...later.values()].some((t) => t > now);
screen('mareez', (pid) => {
  const p = db.patient(pid); if (!p) { db.set('mode', null).then(() => go('home', true)); return null; }
  const { slot, day: d, list } = pending(p); const s = SLOTS[slot] ?? SLOTS.subah;
  if (just && Date.now() - just.at > 8000) just = null;
  const order = [...list].sort((a, b) => (later.get(a.id) ?? 0) - (later.get(b.id) ?? 0));
  const m = just ? db.med(just.medId) : order[0]; const sl = just?.slot ?? slot;
  document.body.style.setProperty('--c', s.bg);
  const next = slotsOf(p).slice(slotsOf(p).indexOf(slot) + 1).find((q) => db.medsOf(pid).some((x) => onCard(x, q, p)));
  const lockBtn = html`<button type="button" class="hold" data-act="_none" aria-label="باہر جانے کے لیے 3 سیکنڈ دبا کر رکھیں"><i></i>${ic('lock')}<span>باہر: ${n(3)} سیکنڈ دبائیں</span></button>`;
  const body = m ? html`<div class="now" ${slotVars(sl)} data-key="${sl}|${m.id}"><div class="now-h">${ic(SLOTS[sl].icon)}<span>${SLOTS[sl].name}</span></div>${isExpired(m) ? note('bad', 'ایکسپائری گزر گئی۔ لینے سے پہلے فارماسسٹ سے پوچھیں۔') : ''}<div class="now-r">${mainPhoto(m)}<div class="now-d">${n(numText(amountOf(m, sl, p)))}${pills(m, amountOf(m, sl, p))}<b>${doseWords(m, amountOf(m, sl, p))}</b></div></div>${food(m.food)}${medName(m) ? html`<span>${medName(m)} ${tag(m)}</span>` : tag(m)}</div>`
    : html`<div class="now" ${slotVars(slot ?? 'subah')}><div class="now-h">${ic(s.icon)}<span>${s.name}</span></div><div class="fin">${ic('tick')}<h2>اس وقت کی سب دوائیں ہو گئیں</h2>${next ? html`<p>اب اگلی دوا <b>${SLOTS[next].name}</b> کو ہے۔</p><span class="tag" style="background:${SLOTS[next].bg};color:${SLOTS[next].ink};padding:14px 26px;font-size:1.4rem;display:flex;gap:12px;align-items:center">${ic(SLOTS[next].icon)}${SLOTS[next].name}</span>` : html`<p>آج کی سب دوائیں ہو گئیں۔ اب کل صبح۔</p>`}</div></div>`;
  return {
    title: p.name, bare: true, help: '', back: () => {},
    p: ['Simplicity: sirf 4 button', 'Feedback: sabz tick aur waqt, phir button band', 'Error prevention: do dafa nahi li ja sakti, ghalti wapas hoti hai, bahar ka button 3 second'],
    body: html`<div style="display:flex;justify-content:center;margin:0 0 12px" data-p="Error prevention: ghalti se bahar na jaye">${lockBtn}</div>${body}`,
    foot: html`<div class="four ${m ? '' : 'two-only'}" data-p="Affordance: bare ubhre hue button">${m ? html`${btn(just ? '_none' : 'leli', just ? html`${n(clock(just.at))} پر لی` : 'لے لی', { icon: 'tick', cls: `main le ${just ? 'done' : ''}`, off: Boolean(just) })}${just ? btn('undo', 'واپس لائیں', { icon: 'wapas' }) : btn('nahi', 'ابھی نہیں', { icon: 'ghari' })}` : ''}${btn('sunein', 'سنیں', { icon: 'sunein' })}<a class="btn" href="#/madad/${pid}">${ic('madad')}<span>مدد</span></a></div>`,
    on: {
      async leli() { const row = await take(m, sl, d); if (!row) return; voice.tickSound(); later.delete(m.id); just = row; const t = ++turnOf; render(); setTimeout(() => { if (turnOf === t && just) { just = null; if (location.hash.startsWith('#/mareez')) render(); } }, 8000); },
      async undo() { const row = just; just = null; turnOf++; await untake(row); render(); toast('واپس ہو گئی۔ دوا ابھی باقی ہے۔'); },
      nahi() { later.set(m.id, Date.now() + 15 * 60000); toast(html`ٹھیک ہے۔ ${n(15)} منٹ بعد پھر یاد دلائیں گے۔`); render(); },
      async sunein() { const x = m ? { ...sentence(m, sl, p), voice: m.voice } : { text: 'اس وقت کی سب دوائیں ہو گئیں۔', clips: ['sab-ho-gayin'] }; if (!(await talk(x))) toast('آواز نہیں ملی۔ گھر والوں سے کہیں کہ آواز ریکارڈ کریں۔', { kind: 'bad', seconds: 6 }); },
    },
    after(view) {
      const h = $('.hold', view); let t;
      const down = (e) => { if (e.type === 'keydown' && (e.repeat || !['Enter', ' '].includes(e.key))) return; h.classList.add('down'); clearTimeout(t); t = setTimeout(async () => { just = null; await db.set('mode', null); go(`card/${pid}`, true); toast('مریض موڈ بند ہو گیا'); }, 3000); };
      const up = () => { h.classList.remove('down'); clearTimeout(t); };
      h.addEventListener('pointerdown', down); h.addEventListener('keydown', down); for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur']) h.addEventListener(e, up); h.addEventListener('contextmenu', (e) => e.preventDefault());
      const tick = setInterval(() => { const q = pending(p); if (!just && (q.slot !== slot || q.day !== d)) render(); }, 20000);
      return () => { clearInterval(tick); clearTimeout(t); document.body.style.removeProperty('--c'); };
    },
  };
});

/* ---------- aaj ki dawai (helper) ---------- */
screen('aaj', (pid) => {
  const p = db.patient(pid); if (!p) { go('mere', true); return null; }
  const d = medDay(); const cur = currentSlot(p); const meds = db.medsOf(pid); const prn = meds.filter((m) => m.freq === 'prn' && isActive(m)); let missed = false;
  const rows = slotsOf(p).map((s) => { const list = meds.filter((m) => onCard(m, s, p) && (m.freq !== 'hafta' || m.weekdays.includes(new Date(`${d}T12:00`).getDay()))).map((m) => ({ m, ...state(m, s, d, p) })).filter((x) => x.is !== 'na'); if (!list.length) return ''; if (list.some((x) => x.is === 'chhooti')) missed = true;
    return html`<section class="slot" ${slotVars(s)}>${slotHead(s, s === cur ? html`<span class="tag" style="margin-inline-start:auto;background:#fff;color:#14231C;font-size:1rem">ابھی</span>` : '')}<ul>${list.map(({ m, log, is }) => html`<li class="item" style="border:0;border-top:2px solid var(--line);border-radius:0">${mainPhoto(m, 'sm')}<div><b>${doseWords(m, amountOf(m, s, p))}</b><br><small>${medName(m)} ${FOODS[m.food].name}</small></div>
      ${is === 'li' ? html`<div class="row wide">${btn('_none', html`${n(clock(log.at))} پر لی`, { icon: 'tick', cls: 'mini', off: true })}${btn('undo', 'واپس لائیں', { icon: 'wapas', cls: 'mini', data: { m: m.id, s } })}</div>` : is === 'abhi' ? btn('li', 'لے لی', { icon: 'tick', cls: 'main wide', data: { m: m.id, s } }) : is === 'chhooti' ? html`<div class="row wide">${log?.reason ? html`<span class="tag badli">چھوٹی: ${REASONS[log.reason]}</span>` : html`<span class="tag bad" style="flex:none">چھوٹ گئی</span>`}${btn('wajah', log?.reason ? 'وجہ بدلیں' : 'وجہ لکھیں', { icon: 'qalam', cls: 'mini', data: { m: m.id, s } })}${btn('lipehle', 'وقت پر لی تھی', { icon: 'tick', cls: 'mini', data: { m: m.id, s } })}</div>` : html`<small>ابھی وقت نہیں ہوا</small>`}</li>`)}</ul></section>`; });
  return {
    title: 'آج کی دوا', help: 'آج کی سب دوائیں۔ جو لے لی ہے اس پر لے لی دبائیں۔ غلطی ہو تو واپس لائیں دبائیں۔', p: ['Visibility: kaunsi li, kaunsi baqi, ek nazar mein', 'Feedback: li to waqt ke saath tick', 'Error prevention: aane wale waqt ki dawai abhi nahi dabti'],
    body: html`<h2>${p.name}، ${day(d)}</h2>${missed ? html`${note('warn', 'کوئی دوا چھوٹ گئی ہے۔ اب کیا کرنا ہے، ڈاکٹر یا فارماسسٹ سے پوچھیں۔', 'khatra')}${link('tel:1123', 'ٹیلی طبیب 1123 کو کال کریں', { icon: 'phone', ext: false })}` : ''}${rows.some(Boolean) ? rows : empty('dabba', 'آج کوئی دوا نہیں', 'کارڈ میں آج کے دن کی کوئی دوا نہیں لکھی۔')}
      ${prn.length ? html`<section class="prn"><h3>${ic('sawal')} صرف ضرورت پڑنے پر</h3><ul>${prn.map((m) => { const l = lastPrn(m); return html`<li class="item" style="border:0">${mainPhoto(m, 'sm')}<div><b>${doseWords(m, m.prn)}</b> ${medName(m)}<br>${l ? html`<b>آخری دفعہ: ${day(l.day)}، ${n(clock(l.at))}</b>` : html`<small>ابھی تک نہیں لی</small>`}</div>${btn('prn', 'ابھی لی', { icon: 'tick', cls: 'wide', data: { m: m.id } })}</li>`; })}</ul></section>` : ''}`,
    foot: link(`#/haal/${pid}`, 'آج کا حال گھر والوں کو', { icon: 'whatsapp', ext: false }),
    on: {
      async li({ m, s }) { const row = await take(db.med(m), s, d); refresh(); voice.tickSound(); if (row) toast(html`${n(clock(row.at))} پر لی`); },
      async undo({ m, s }) { const l = state(db.med(m), s, d, p).log; if (l) await untake(l); refresh(); toast('واپس ہو گئی۔ دوا ابھی باقی ہے۔'); },
      async wajah({ m, s }) { await askReason(db.med(m), s, d); refresh(); },
      async lipehle({ m, s }) { if (await ask({ i: 'tick', title: 'یہ دوا اپنے وقت پر لی گئی تھی؟', text: 'صرف تب ہاں کریں جب دوا واقعی لی جا چکی ہو۔ یہ بٹن اب دوا لینے کا مشورہ نہیں ہے۔', yes: 'ہاں، لی جا چکی ہے', no: 'نہیں' })) { await take(db.med(m), s, d); refresh(); } },
      async prn({ m }) { const x = db.med(m); const l = lastPrn(x); if (l && Date.now() - l.at < 6 * 3600000 && !(await ask({ i: 'khatra', title: html`یہ دوا ${n(clock(l.at))} پر لی گئی تھی`, text: 'دوبارہ لینے سے پہلے پرچی دیکھیں کہ کتنی دیر بعد لے سکتے ہیں۔ شک ہو تو ڈاکٹر یا فارماسسٹ سے پوچھیں۔', yes: 'لے لی گئی، لکھ دیں', no: 'نہیں لی' }))) return; const row = await take(x, 'prn'); refresh(); toast('لکھ دیا', { undo: async () => { await untake(row); refresh(); } }); },
    },
  };
});
export async function askReason(m, slot, d) {
  const r = await ask({ i: 'sawal', title: 'دوا کیوں چھوٹی؟', body: html`<div class="choices">${Object.entries(REASONS).map(([k, t]) => html`<button type="button" class="pick" data-r="${k}">${t}</button>`)}</div>`, no: 'رہنے دیں' });
  if (r && r !== true) { await reason(m, slot, d, r); toast('وجہ لکھ دی۔ اب کیا کرنا ہے، ڈاکٹر یا فارماسسٹ سے پوچھیں۔', { seconds: 6 }); }
}

/* ---------- madad ---------- */
screen('madad', (pid) => {
  const p = db.patient(pid) ?? { contacts: [], name: '' }; const inMode = db.get('mode') === pid;
  return {
    title: 'مدد', help: 'گھر والوں کو یا ایمبولینس کو کال کرنے کے لیے بٹن دبائیں۔', back: inMode ? () => go(`mareez/${pid}`, true) : undefined, p: ['Visual hierarchy: call ke button sab se bare', 'Simplicity: ek dabane par call'],
    body: html`${p.contacts.map((c) => link(`tel:${c.phone}`, html`${c.name} کو کال`, { icon: 'phone', cls: 'main big wide', ext: false }))}
      ${link('tel:1122', html`ایمبولینس، ریسکیو ${n(1122)}`, { icon: 'phone', cls: 'main red big wide', ext: false })}
      ${link('tel:1123', html`مفت ڈاکٹر کا مشورہ، ٹیلی طبیب ${n(1123)}`, { icon: 'doctor', cls: 'wide', ext: false })}
      ${!p.contacts.length && !inMode && p.id ? note('warn', html`گھر والوں کا نمبر ابھی نہیں لکھا۔ <a href="#/maloomat/${pid}">نمبر لکھیں</a>`, 'phone') : ''}
      <div class="stat"><div>بلڈ گروپ<br><span class="big-n">${p.blood || '—'}</span></div><div>الرجی<br><b>${p.allergy || 'نہیں لکھی'}</b></div></div>
      ${p.id ? html`<h3>یہ سب دوائیں چل رہی ہیں</h3><ul class="list">${db.medsOf(p.id).filter((m) => isActive(m)).map((m) => html`<li class="item">${mainPhoto(m, 'sm')}<div><b>${medName(m) || FORMS[m.form].name}</b></div></li>`)}</ul>` : ''}`,
    foot: inMode ? btn('wapas', 'دوا پر واپس', { icon: 'peeche', cls: 'big' }) : '',
    on: { wapas: () => go(`mareez/${pid}`, true) },
  };
});
export { unitText, raw };
/* notification dabane par: seedha us mareez ki aaj ki dawai */
screen('dawai-abhi', () => { const id = db.get('device')?.patientId ?? lastPatient()?.id; go(id ? `aaj/${id}` : 'home', true); return null; });
