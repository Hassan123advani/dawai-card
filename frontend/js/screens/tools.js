// Aur sahoolatein: yaad dehani, hifazat, doctor, print.
import * as db from '../db.js';
import * as cloud from '../cloud.js';
import * as draw from '../draw.js';
import qrcode from '../qrcode.js';
import * as voice from '../voice.js';
import { FOODS, FORMS, RAMZAN_SLOTS, REASONS, SLOTS, addDays, clock, currentSlot, dateStr, daysLeft, doseWords, emptyMed, googleLink, ics, isActive, isDone, isExpired, isLow, lastDay, medDay, medEvents, numText, onCard, packMeds, parseDate, parseGS1, quiz, reminderPlan, runsOn, slotsOf, dosesOf, unpackMeds } from '../core.js';
import { back, go, refresh, screen, showError, talk } from '../app-core.js';
import { state } from '../doses.js';
import { canScan, scan } from '../scan.js';
import { $, amountOf, ask, btn, choice, day, door, download, empty, field, fullDay, html, ic, link, mainPhoto, maps, medName, n, note, pills, raw, share, slotHead, slotVars, speak, takePhoto, time, toast, wa } from '../ui.js';
import { askReason, cardBody, lastPatient, printCard } from './main.js';
import { recActs, recBox, startDraft } from './form.js';

/** Mareez wali screen: mareez na ho to pehle card banane ko kaho. */
export const pscreen = (name, make) => screen(name, (pid, ...rest) => {
  const p = db.patient(pid);
  if (!p) return { title: 'پہلے کارڈ بنائیں', help: 'اس سہولت کے لیے پہلے مریض کا کارڈ بنائیں۔', body: empty('card', 'پہلے مریض کا کارڈ بنائیں', 'یہ سہولت کارڈ میں لکھی دواؤں سے چلتی ہے۔'), foot: btn('naya', 'کارڈ بنائیں', { icon: 'jama', cls: 'main big' }), on: { naya: () => startDraft() } };
  return make(p, db.medsOf(pid), ...rest);
});
const live = (meds) => meds.filter((m) => isActive(m));
const label = (m) => medName(m) || FORMS[m.form].name;

screen('sahoolat', (open) => {
  const p = lastPatient(); const id = p?.id ?? '-'; const mine = p ? live(db.medsOf(id)) : []; const low = mine.filter((m) => isLow(m, p)).length; const exp = mine.filter((m) => isExpired(m)).length;
  const expTag = exp ? html`<span class="tag bad">${n(exp)} ایکسپائر</span>` : ''; const lowTag = low ? html`<span class="tag badli">${n(low)} ختم ہونے والی</span>` : '';
  const G = {
    yaad: ['ghari', 'یاد دہانی', 'الارم، گھر والوں کو خبر، رمضان', [door(`#/waqt/${id}`, 'ghari', 'وقت اور الارم', 'فون پر، کیلنڈر میں، ایپ بند ہو تب بھی'), door(`#/ghar/${id}`, 'log', 'گھر والوں کو خبر', 'دوا رہ جائے تو ان کے فون پر'), door(`#/haal/${id}`, 'whatsapp', 'آج کا حال', 'واٹس ایپ پر بھیجیں'), door(`#/ramzan/${id}`, 'sehri', 'رمضان موڈ', 'سحری اور افطار')]],
    hifazat: ['dhaal', 'حفاظت', exp || low ? html`${expTag} ${lowTag}` : 'ٹیسٹ، ایکسپائری، نئی پرچی', [door(`#/test/${id}`, 'sawal', 'سمجھ کا ٹیسٹ', '3 آسان سوال'), ...(canScan() ? [door(`#/dabba/${id}`, 'barcode', 'کیا یہ وہی ڈبہ ہے؟', 'بارکوڈ سے پہچانیں')] : []), door(`#/parchi/${id}`, 'nayi', 'نئی پرچی آئی', 'جاری، بدلی یا بند'), door(`#/khatam/${id}`, 'patta', 'دوا کتنی بچی', lowTag), door(`#/expiry/${id}`, 'khatra', 'ایکسپائری', expTag), door(`#/band/${id}`, 'nahi', 'بند دوائیں'), door('#/asli', 'dhaal', 'اصلی یا نقلی دوا'), door('#/antibiotic', 'capsule', 'اینٹی بائیوٹک کی احتیاط')]],
    doctor: ['doctor', 'ڈاکٹر', 'ایک صفحہ، چارٹ، بی پی، رپورٹیں', [door(`#/safha/${id}`, 'kaghaz', 'ڈاکٹر کے پاس جانا', 'سب کچھ 1 صفحے پر'), door(`#/hafta/${id}`, 'chart', 'ہفتہ وار چارٹ', 'کون سی دوا چھوٹی'), door(`#/naap/${id}`, 'dil', 'بی پی، شوگر، بخار', 'نمبر لکھیں'), door(`#/takleef/${id}`, 'lafz', 'تکلیف لکھیں یا بولیں'), door(`#/tareekh/${id}`, 'calendar', 'اگلی تاریخ'), door(`#/report/${id}`, 'tasveer', 'ٹیسٹ کی رپورٹیں', 'تصویر میں محفوظ'), door(`#/maloomat/${id}`, 'madad', 'مدد کی معلومات', 'گھر کا نمبر، بلڈ گروپ، الرجی')]],
    print: ['print', 'پرنٹ', 'کارڈ، سٹیکر، لاک سکرین', [door(`#/chhaap/${id}`, 'card', 'کارڈ پرنٹ کریں'), door(`#/sticker/${id}`, 'sticker', 'ڈبوں کے سٹیکر'), door(`#/wallpaper/${id}`, 'tasveer', 'لاک سکرین کی تصویر'), door(`#/qr/${id}`, 'qr', 'کیو آر کوڈ')]],
    ghar: ['ghar', 'گھر کی صحت', 'ٹیکے، ڈینگی، گرمی، خون، ہسپتال', [door('#/number', 'phone', 'ضروری نمبر', 'ایمبولینس، مفت ڈاکٹر'), door('#/qareeb', 'naqsha', 'قریبی ہسپتال اور مرکز'), door('#/teeke', 'bacha', 'بچوں کے ٹیکے', 'تاریخیں خود نکلتی ہیں'), door('#/dengue', 'machhar', 'ڈینگی اور بخار'), door('#/dast', 'pani', 'دست اور او آر ایس'), door('#/garmi', 'garmi', 'گرمی اور ہوا', 'آج کا حال'), door('#/khoon', 'khoon', 'خون چاہیے'), door('#/hamal', 'hamal', 'حمل کے معائنے'), door('#/kutta', 'kutta', 'کتا کاٹ لے تو'), door('#/kharcha', 'paisa', 'دوا کا خرچہ')]],
  };
  const g = G[open]; const who = db.data.patients.length > 1 ? html`<h3>کس مریض کے لیے؟</h3><div class="chips">${db.data.patients.map((x) => html`<button type="button" class="pick ${x.id === id ? 'on' : ''}" aria-pressed="${String(x.id === id)}" data-act="kis" data-id="${x.id}">${ic('mareez')}<span>${x.name}</span></button>`)}</div>` : p ? html`<p>مریض: <b>${p.name}</b></p>` : '';
  const on = { async kis({ id: x }) { await db.set('last', x); refresh(); } };
  if (g) return { title: g[1], help: `${g[1]} کی سہولتیں۔ جو چاہیے اس پر دبائیں۔`, on, p: ['Simplicity: ek waqt mein ek hi group', 'Consistency: har darwaza ek jaisa, nishan aur lafz saath'], body: html`${open === 'ghar' ? '' : p ? who : note('warn', 'یہ سہولتیں کارڈ سے چلتی ہیں۔ پہلے مریض کا کارڈ بنائیں۔', 'card')}<div class="tiles">${g[3]}</div>` };
  return {
    title: 'اور سہولتیں', help: 'یہاں یاد دہانی، حفاظت، ڈاکٹر، پرنٹ اور گھر کی صحت کی سہولتیں ہیں۔ جو چاہیے اس پر دبائیں۔', back: () => go('home'), on,
    p: ['Simplicity: 30 se zyada sahoolatein, par samne sirf chand darwaze', 'Consistency: har darwaza ek jaisa, nishan aur lafz saath', 'Visibility: khatre ka nishan group ke bahar hi nazar aata hai'],
    body: html`${who}<div class="tiles">${Object.entries(G).map(([k, [i, t, s]]) => door(`#/sahoolat/${k}`, i, t, s))}</div><section class="group"><div class="tiles">${door('#/setting', 'setting', 'ترتیبات اور بیک اپ', 'بڑی لکھائی، بیک اپ، آواز')}${door('#/zariye', 'kaghaz', 'یہ معلومات کہاں سے ہیں')}</div></section>`,
  };
});

/* ================= yaad dehani ================= */
const CUES = ['ناشتہ', 'اذان', 'دوپہر کا کھانا', 'چائے', 'رات کا کھانا', 'سونا'];
pscreen('waqt', (p, meds) => {
  const slots = slotsOf(p).filter((s) => live(meds).some((m) => onCard(m, s, p))); const plan = reminderPlan(live(meds), p); const ev = medEvents(plan);
  const dev = db.get('device'); const on = dev?.patientId === p.id; const other = dev?.patientId && !on ? db.patient(dev.patientId) : null;
  const iphone = cloud.isIPhone() && !cloud.installed();
  return {
    title: 'وقت اور الارم', help: 'ہر وقت کے سامنے گھڑی کا وقت لکھیں۔ پھر نیچے سے یاد دہانی چالو کریں۔', p: ['Consistency: waqt ka rang wohi', 'Error prevention: app waqt khud nahi bharti', 'Visibility: saaf likha hai ke app band ho to kya hoga'],
    body: html`<p>وقت وہ لکھیں جو ڈاکٹر نے بتایا۔ ساتھ روز کا کوئی نشان چنیں، جیسے ناشتہ یا اذان، تاکہ بغیر گھڑی کے بھی یاد رہے۔</p>
      ${slots.length ? slots.map((s) => html`<section class="slot" ${slotVars(s)}>${slotHead(s)}<div style="padding:12px 16px;display:grid;gap:12px">${field(`t-${s}`, 'گھڑی کا وقت', p.times?.[s]?.t ?? '', 'type="time"')}<label class="field"><span>روز کا نشان</span><select name="c-${s}"><option value="">کوئی نہیں</option>${CUES.map((c) => html`<option ${raw(p.times?.[s]?.cue === c ? 'selected' : '')}>${c}</option>`)}</select></label></div></section>`) : empty('ghari', 'مقررہ وقت والی کوئی دوا نہیں', 'کارڈ میں وقت والی دوا لکھیں تو یہاں وقت لگے گا۔')}
      <section class="group"><h2>${ic('phone')} ایپ بند ہو تب بھی یاد دہانی</h2>
        ${on ? html`${note('ok', html`<b>چالو ہے۔</b> وقت پر اس فون پر پیغام آئے گا، اور 15 منٹ تک "لے لی" نہ دبے تو ایک دفعہ پھر۔ اس کے لیے فون پر انٹرنیٹ ہونا ضروری ہے۔`)}<div class="row">${btn('jaanch', 'ابھی آزما کر دیکھیں', { icon: 'sunein' })}${btn('band', 'بند کریں', { icon: 'nahi', cls: 'red' })}</div>`
        : other ? note('warn', html`اس فون پر ابھی ${other.name} کی یاد دہانی چالو ہے۔ ایک فون پر ایک ہی مریض کی چل سکتی ہے۔`) : ''}
        ${!on ? iphone ? note('warn', 'آئی فون پر پہلے یہ کریں: نیچے Share کا بٹن، پھر "Add to Home Screen"۔ پھر ہوم سکرین سے ایپ کھول کر یہاں واپس آئیں۔', 'phone') : cloud.pushSupport() ? btn('chalu', 'فون پر یاد دہانی چالو کریں', { icon: 'ghari', cls: 'main wide', off: !plan.length }) : note('warn', 'اس براؤزر میں یہ سہولت نہیں۔ نیچے والا کیلنڈر استعمال کریں۔') : ''}
        ${!on && !plan.length ? html`<p>پہلے اوپر وقت لکھیں، پھر یہ بٹن کھلے گا۔</p>` : ''}<small>پیغام میں دوا یا بیماری کا نام نہیں ہوتا، صرف "دوا کا وقت"۔</small></section>
      <section class="group"><h2>${ic('calendar')} فون کے کیلنڈر میں ڈالیں</h2><p>انٹرنیٹ نہ ہو تب بھی کیلنڈر کا الارم بجتا ہے۔ ویب سائٹ بند ہو تو خود الارم نہیں بجا سکتی، اس لیے یہ سب سے پکا طریقہ ہے۔</p>
        ${btn('ics', 'سب وقت کیلنڈر میں ڈالیں', { icon: 'calendar', cls: 'wide', off: !plan.length })}
        ${ev.map((e, i) => link(googleLink(e), html`گوگل کیلنڈر: ${SLOTS[plan[i].slot].name} ${time(plan[i].t)}`, { icon: 'calendar', cls: 'wide' }))}<small>کارڈ یا وقت بدلیں تو کیلنڈر میں بھی دوبارہ ڈالیں اور پرانا مٹا دیں۔</small></section>
      ${note('ok', 'ایپ کھلی ہو تو وقت پر بڑی سکرین اور گھنٹی خود آتی ہے۔', 'ghari')}`,
    on: {
      async chalu(_, el) { el.disabled = true; try { await cloud.turnOn(p.id); toast('یاد دہانی چالو ہو گئی'); } catch (e) { toast(e.code === 'DENIED' ? 'نوٹیفکیشن کی اجازت نہیں ملی۔ براؤزر کی ترتیبات میں اس سائٹ کو اجازت دیں۔' : cloud.cloudText(e), { kind: 'bad', seconds: 8 }); } refresh(); },
      async jaanch() { toast('پیغام بھیج رہے ہیں، ایک منٹ لگ سکتا ہے'); try { await cloud.call('POST', '/api/device/test', {}); toast('پیغام بھیج دیا۔ فون کے اوپر دیکھیں۔'); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } },
      async band() { try { await cloud.turnOff(); toast('یاد دہانی بند ہو گئی'); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } refresh(); },
      ics() { download(new Blob([ics(ev)], { type: 'text/calendar' }), 'dawai-ka-waqt.ics'); toast('فائل بن گئی۔ اسے کھولیں اور "Add" دبائیں۔', { seconds: 7 }); },
    },
    async change(name, v) { const s = name.slice(2); const times = structuredClone(p.times ?? {}); times[s] = { ...times[s], [name[0] === 't' ? 't' : 'cue']: v }; if (!times[s].t && !times[s].cue) delete times[s]; await db.savePatient({ ...p, times }); refresh(); toast('وقت محفوظ ہو گیا'); },
  };
});

pscreen('ghar', (p) => {
  const dev = db.get('device'); const on = dev?.patientId === p.id; const code = db.get('invite'); const fresh = code?.exp > Date.now() && on;
  return {
    title: 'گھر والوں کو خبر', help: 'دوا وقت پر نہ لی جائے تو گھر والوں کے فون پر پیغام جا سکتا ہے۔', p: ['Visibility: kaun dekh raha hai aur kya dekh raha hai, saaf likha hai', 'Error prevention: code sirf 24 ghante aur ek hi dafa chalta hai'],
    body: html`<p>دوا وقت پر نہ لی جائے تو بیٹے، بیٹی یا جسے آپ چاہیں، ان کے فون پر پیغام چلا جائے گا۔ دوا یا بیماری کا نام نہیں جاتا، صرف وقت۔</p>
      <section class="group"><h2>${ic('mareez')} یہ مریض کا فون ہے</h2>${on ? html`
        <h3>کتنی دیر بعد خبر جائے؟</h3>${choice('der', [30, 60, 120].map((v) => ({ v: String(v), t: v === 30 ? 'آدھا گھنٹہ' : v === 60 ? '1 گھنٹہ' : '2 گھنٹے' })), String(dev.grace ?? 60), { cls: 'three-up' })}
        ${fresh ? html`<div class="note ok" style="display:block;text-align:center">گھر والے کے فون میں یہ کوڈ لکھیں<div class="big-n">${code.code.slice(0, 4)} ${code.code.slice(4)}</div><small>24 گھنٹے چلے گا، صرف ایک دفعہ</small></div>${link(wa(`پرائیویٹ ڈاکٹر کھولیں ${location.origin} پھر "اور سہولتیں"، "گھر والوں کو خبر" میں یہ کوڈ لکھیں: ${code.code}`), 'کوڈ واٹس ایپ پر بھیجیں', { icon: 'whatsapp', cls: 'wide' })}` : btn('code', 'گھر والے کو جوڑنے کا کوڈ لیں', { icon: 'log', cls: 'main wide' })}
        ${btn('hatao', 'سب جڑے ہوئے لوگ ہٹائیں', { icon: 'nahi', cls: 'red wide' })}` : html`${note('warn', 'پہلے اس فون پر یاد دہانی چالو کریں۔ تبھی پتا چلے گا کہ دوا رہ گئی۔', 'ghari')}${link(`#/waqt/${p.id}`, 'یاد دہانی چالو کریں', { icon: 'ghari', cls: 'main wide', ext: false })}`}</section>
      ${watchBox()}`,
    on: {
      async code(_, el) { el.disabled = true; try { const r = await cloud.call('POST', '/api/family/invite', {}); await db.set('invite', { code: r.code, exp: r.expiresAt }); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } refresh(); },
      async der({ v }) { await db.set('device', { ...dev, grace: Number(v) }); refresh(); try { await cloud.syncPlan(true); toast('محفوظ ہو گیا'); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } },
      async hatao() { if (await ask({ i: 'log', title: 'سب جڑے ہوئے لوگ ہٹائیں؟', text: 'انہیں دوا رہ جانے کی خبر نہیں جائے گی۔ دوبارہ جوڑنے کے لیے نیا کوڈ لگے گا۔', yes: 'ہٹائیں', no: 'رہنے دیں', bad: true })) try { await cloud.call('DELETE', '/api/family/watchers'); toast('ہٹا دیا'); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } },
      ...watchActs,
    },
    after: loadWatch,
  };
});
screen('jorna', () => ({ title: 'گھر والوں کو خبر', help: 'مریض کے فون سے ملا کوڈ یہاں لکھیں۔', body: watchBox(), on: watchActs, after: loadWatch }));
const watchBox = () => html`<section class="group"><h2>${ic('log')} یہ گھر والے کا فون ہے</h2><div id="dekh"></div>${field('code', 'مریض کے فون سے ملا 8 ہندسوں کا کوڈ', '', 'type="text" inputmode="numeric" maxlength="9" dir="ltr"')}${btn('jorna', 'اس فون پر خبر چالو کریں', { icon: 'log', cls: 'wide' })}<small>مریض کی طرف سے صرف وقت اور "لی یا نہیں لی" آتا ہے۔</small></section>`;
const watchActs = {
  async jorna(_, el) {
    const code = $('[name=code]').value.replace(/\D/g, ''); if (code.length !== 8) return showError('کوڈ کے پورے 8 ہندسے لکھیں۔');
    if (!cloud.pushSupport() || (cloud.isIPhone() && !cloud.installed())) return showError('اس براؤزر میں پیغام نہیں آ سکتا۔ آئی فون پر پہلے Share دبا کر "Add to Home Screen" کریں۔');
    el.disabled = true;
    try { await cloud.register(); await cloud.call('POST', '/api/family/join', { code }); toast('جڑ گئے۔ دوا رہ جائے گی تو یہاں پیغام آئے گا۔', { seconds: 6 }); } catch (e) { showError(e.code === 'DENIED' ? 'نوٹیفکیشن کی اجازت نہیں ملی۔ براؤزر کی ترتیبات میں اجازت دیں۔' : cloud.cloudText(e)); }
    return refresh();
  },
};
async function loadWatch(view) {
  const el = $('#dekh', view); if (!el || !db.get('device')) return;
  try { const { patients } = await cloud.call('GET', '/api/family/status'); el.innerHTML = String(patients.map((q) => html`<div class="slot" style="--c:var(--line);margin-bottom:12px"><ul>${q.slots.map((s) => html`<li class="item" style="border:0">${ic(SLOTS[s.slot].icon)}<div><b>${SLOTS[s.slot].name}</b> ${time(s.t)}</div>${s.doneAt ? html`<span class="tag nayi">${n(clock(s.doneAt))} پر لی</span>` : html`<span>ابھی نہیں</span>`}</li>`)}</ul></div>`).join('')); } catch { /* net nahi: purani screen theek hai */ }
}

pscreen('haal', (p, meds) => {
  const d = medDay(); const rows = [];
  for (const s of slotsOf(p)) for (const m of meds) if (runsOn(m, d) && dosesOf(m, p)[s] > 0) { const st = state(m, s, d, p); if (st.is !== 'na') rows.push([s, m, st]); }
  const took = rows.filter((r) => r[2].is === 'li').length;
  const text = `${p.name}: آج کا حال\n${rows.map(([s, m, { is, log }]) => `${SLOTS[s].name}، ${m.name || FORMS[m.form].name}: ${is === 'li' ? `${clock(log.at)} پر لی` : is === 'chhooti' ? `چھوٹ گئی${log?.reason ? ` (${REASONS[log.reason]})` : ''}` : 'ابھی باقی'}`).join('\n')}\nکل ${rows.length} میں سے ${took} لی۔`;
  return {
    title: 'آج کا حال', help: 'آج کون سی دوا لی گئی، یہ گھر والوں کو واٹس ایپ پر بھیجیں۔', p: ['Visibility: bhejne se pehle poora paigham nazar aata hai'],
    body: html`${rows.length ? html`<p class="big-n" style="text-align:center">${took}/${rows.length}</p><h3>یہ پیغام جائے گا</h3><div class="note ok" style="white-space:pre-wrap">${text}</div>` : empty('dabba', 'آج کوئی دوا نہیں', 'آج کے دن کی کوئی دوا کارڈ میں نہیں۔')}`,
    foot: rows.length ? html`${link(wa(text), 'واٹس ایپ', { icon: 'whatsapp', cls: 'main big' })}${p.contacts[0] ? link(wa(text, p.contacts[0].phone), html`${p.contacts[0].name} کو بھیجیں`, { icon: 'log' }) : ''}` : '',
  };
});

pscreen('ramzan', (p, meds) => {
  const list = live(meds).filter((m) => m.freq !== 'prn'); const ok = (m) => m.ramzan && (m.ramzan.ruki || RAMZAN_SLOTS.some((s) => m.ramzan[s] > 0));
  const step = (m, s) => { const v = m.ramzan?.[s] || 0; return html`<div class="count" ${slotVars(s)}><div class="count-h">${ic(SLOTS[s].icon)}<span>${SLOTS[s].name}</span></div><div class="stepper"><button type="button" data-act="mor" data-m="${m.id}" data-s="${s}" data-d="1" aria-label="بڑھائیں">${ic('jama')}</button><output><input name="r-${s}-${m.id}" inputmode="decimal" value="${v || ''}" placeholder="–" aria-label="${SLOTS[s].name} کی مقدار"><small>${v ? doseWords(m, v) : 'نہیں لینی'}</small></output><button type="button" data-act="mor" data-m="${m.id}" data-s="${s}" data-d="-1" ${raw(v ? '' : 'disabled')} aria-label="کم کریں">${ic('kam')}</button></div></div>`; };
  const put = async (m, patch) => { await db.saveMed({ ...m, ramzan: { ...m.ramzan, ...patch } }); refresh(); };
  return {
    title: 'رمضان موڈ', help: 'ڈاکٹر سے پوچھ کر لکھیں کہ سحری اور افطار میں کتنی دوا لینی ہے۔ ایپ خود کچھ نہیں بدلتی۔', p: ['Error prevention: har dawai ka waqt likhe baghair chalu nahi hota', 'Consistency: sehri aur iftar ka apna rang aur nishan'],
    body: html`${note('bad', html`<b>پہلے ڈاکٹر سے پوچھیں</b> کہ روزے میں کون سی دوا کب اور کتنی لینی ہے، اور روزہ رکھنا ٹھیک ہے یا نہیں۔ ایپ خود کچھ نہیں بدلتی۔`)}
      ${p.ramzan ? note('ok', html`<b>رمضان موڈ چالو ہے۔</b> کارڈ میں اب سحری، افطار اور رات ہیں۔`, 'sehri') : ''}
      ${list.length ? list.map((m) => html`<section class="group"><div class="item">${mainPhoto(m, 'sm')}<div><b>${label(m)}</b><br><small>${FOODS[m.food].name}</small></div>${ok(m) ? ic('tick') : html`<span class="tag badli">باقی</span>`}</div>${m.ramzan?.ruki ? '' : html`<div class="list">${RAMZAN_SLOTS.map((s) => step(m, s))}</div>`}${choice('ruki', [{ v: m.id, t: 'ڈاکٹر نے رمضان میں یہ دوا روکی ہے', i: 'nahi' }], m.ramzan?.ruki ? m.id : null, { cls: 'one' })}</section>`) : empty('sehri', 'مقررہ وقت والی کوئی دوا نہیں', '')}`,
    foot: p.ramzan ? btn('band', 'رمضان موڈ بند کریں', { icon: 'nahi', cls: 'big' }) : list.length ? btn('chalu', 'رمضان موڈ چالو کریں', { icon: 'sehri', cls: 'main big' }) : '',
    on: {
      mor: ({ m, s, d }) => { const x = db.med(m); return put(x, { [s]: Math.max(0, (x.ramzan?.[s] || 0) + Number(d)) }); },
      ruki: ({ v }) => { const x = db.med(v); return put(x, { ruki: !x.ramzan?.ruki }); },
      async chalu() { const bad = list.find((m) => !ok(m)); if (bad) return showError(`${bad.name || FORMS[bad.form].name} کا سحری یا افطار کا وقت ابھی نہیں لکھا۔ ڈاکٹر سے پوچھ کر لکھیں۔`); await db.savePatient({ ...p, ramzan: true }); refresh(); return toast('رمضان موڈ چالو ہو گیا۔ یاد دہانی کا وقت بھی دیکھ لیں۔', { seconds: 6 }); },
      async band() { await db.savePatient({ ...p, ramzan: false }); refresh(); toast('عام وقت واپس آ گئے'); },
    },
    async change(name, v) { const [, s, ...id] = name.split('-'); const x = db.med(id.join('-')); await put(x, { [s]: Math.max(0, parseFloat(v) || 0) }); },
  };
});

/* ================= hifazat ================= */
let game = null;
pscreen('test', (p, meds) => {
  if (!game || game.pid !== p.id) game = { pid: p.id, qs: quiz(meds, p), i: 0, score: 0, pick: null };
  const q = game.qs[game.i]; const m = q && db.med(q.med);
  const title = 'سمجھ کا ٹیسٹ';
  if (!game.qs.length) return { title, help: 'پہلے کارڈ میں دوا لکھیں۔', body: empty('sawal', 'ٹیسٹ کے لیے دوا نہیں', 'مقررہ وقت والی کم سے کم ایک دوا کارڈ میں لکھیں۔') };
  if (!q) { const all = game.score === game.qs.length; return { title, help: all ? 'سب جواب ٹھیک ہیں۔ شاباش۔' : 'کچھ جواب غلط تھے۔ کارڈ دوبارہ سنیں اور پھر ٹیسٹ کریں۔', body: html`<div class="fin">${ic(all ? 'tick' : 'wapas')}<h2>${all ? 'شاباش! سب ٹھیک۔' : 'کارڈ ایک بار پھر سنیں'}</h2><span class="big-n">${game.score}/${game.qs.length}</span><p>${all ? 'مریض کارڈ سمجھ گیا ہے۔' : 'پھر دوبارہ ٹیسٹ کریں۔ جلدی نہیں ہے۔'}</p></div>`, foot: html`${btn('phir', 'دوبارہ ٹیسٹ', { icon: 'wapas', cls: 'big' })}${link(`#/card/${p.id}`, 'کارڈ دیکھیں', { icon: 'card', ext: false })}`, on: { phir() { game = null; refresh(); } }, after: () => () => { game = null; } }; }
  const say = { dawai: `${SLOTS[q.slot]?.name} کو کون سی دوا لینی ہے؟ تصویر پر دبائیں۔`, waqt: 'یہ دوا کس وقت لینی ہے؟', khana: 'یہ دوا کھانے سے پہلے لینی ہے یا کھانے کے بعد؟', ginti: `${SLOTS[q.slot]?.name} کو یہ دوا کتنی لینی ہے؟` }[q.kind];
  const face = (o) => (q.kind === 'dawai' ? html`${mainPhoto(db.med(o))}<span>${medName(db.med(o))}</span>` : q.kind === 'waqt' ? html`${ic(SLOTS[o].icon)}<span>${SLOTS[o].name}</span>` : q.kind === 'khana' ? html`${ic(o)}<span>${FOODS[o].name}</span>` : html`${n(numText(o))}${pills(m, o)}`);
  const done = game.pick !== null; const right = done && q.right.map(String).includes(String(game.pick));
  return {
    title, help: say, p: ['Feedback: jawab dabate hi sahi ya ghalat, sahi jawab dikhta aur bolta hai', 'Consistency: test mein wohi rang aur nishan jo card par', 'Accessibility: jawab parhne ki zaroorat nahi, tasveer par tap'],
    body: html`<p>${n(`${game.i + 1}/${game.qs.length}`)}</p>${q.slot ? html`<div class="slot-h" ${slotVars(q.slot)} style="border-radius:18px">${ic(SLOTS[q.slot].icon)}<b>${SLOTS[q.slot].name}</b></div>` : ''}<h2 class="q">${say}</h2>${m ? html`<div class="now">${mainPhoto(m)}</div>` : ''}
      <div class="choices ${q.kind === 'khana' ? 'foods' : ''}" data-p="Accessibility: tasveer par tap">${q.options.map((o) => { const good = q.right.map(String).includes(String(o)); return html`<button type="button" class="pick ${done && good ? 'on' : ''}" style="flex-direction:column;${q.kind === 'waqt' ? `background:${SLOTS[o].bg};color:${SLOTS[o].ink};font-size:1.2rem;` : ''}${done && !good && String(o) === String(game.pick) ? 'border-color:#B3261E;opacity:.6;' : ''}" data-act="jawab" data-o="${o}" ${raw(done ? 'disabled' : '')}>${face(o)}${done && good ? ic('tick', 'mark') : ''}</button>`; })}</div>
      ${done ? note(right ? 'ok' : 'warn', right ? 'بالکل ٹھیک!' : 'یہ نہیں۔ صحیح جواب پر ہرا نشان ہے۔', right ? 'tick' : 'wapas') : ''}`,
    foot: done ? btn('agla', 'آگے', { icon: 'aage', cls: 'main big' }) : btn('sunein', 'سنیں', { icon: 'sunein', cls: 'big' }),
    on: {
      sunein: () => speak({ text: say, loud: true }),
      jawab({ o }) { game.pick = o; const okk = q.right.map(String).includes(o); if (okk) game.score++; refresh(); const r = q.kind === 'dawai' ? '' : q.kind === 'waqt' ? q.right.map((s) => SLOTS[s].name).join('، ') : q.kind === 'khana' ? FOODS[q.right[0]].name : doseWords(m, q.right[0]); speak(okk ? { text: 'بالکل ٹھیک', clips: ['theek'] } : { text: `یہ نہیں۔ صحیح جواب: ${r || 'ہرے نشان والی دوا'}` }); },
      agla() { game.i++; game.pick = null; refresh(); },
    },
  };
});

pscreen('dabba', (p, meds) => ({
  title: 'کیا یہ وہی ڈبہ ہے؟', help: 'ڈبے کا بارکوڈ دکھائیں۔ ایپ بتائے گی کہ یہ دوا کارڈ میں ہے یا نہیں۔', p: ['Error prevention: ghalat dabba pakarna', 'Feedback: sabz ya laal, lafz ke saath'],
  body: html`<p>نیا ڈبہ خریدا ہے تو اس کا چوکور بارکوڈ دکھائیں۔ یہ صرف ان دواؤں کو پہچانتا ہے جن کا بارکوڈ پہلے کارڈ میں سکین ہو چکا ہو۔</p><div id="nateeja"></div>${meds.some((m) => m.gtin) ? '' : note('warn', 'ابھی کسی دوا کا بارکوڈ محفوظ نہیں۔ دوا بدلیں، پھر "اور تفصیل" میں بارکوڈ سکین کریں۔', 'barcode')}`,
  foot: btn('scan', 'بارکوڈ سکین کریں', { icon: 'barcode', cls: 'main big' }),
  on: {
    async scan() {
      const r = await scan(); if (!r) return; const g = parseGS1(r); const el = $('#nateeja');
      const hit = g.gtin && live(meds).find((m) => m.gtin === g.gtin); const old = g.gtin && meds.find((m) => m.gtin === g.gtin && !isActive(m)); const exp = g.expiry && g.expiry < dateStr(new Date());
      const msg = !g.gtin ? ['warn', 'یہ دوا کا بارکوڈ نہیں ہے۔ ڈبے کا چوکور نشان دکھائیں۔'] : hit ? ['ok', `یہ وہی دوا ہے: ${hit.name || FORMS[hit.form].name}`] : old ? ['bad', 'یہ دوا بند ہو چکی ہے۔ لینے سے پہلے ڈاکٹر یا فارماسسٹ سے پوچھیں۔'] : ['bad', 'یہ ڈبہ کارڈ کی کسی محفوظ دوا سے نہیں ملتا۔ دوا دینے سے پہلے فارماسسٹ سے پوچھیں۔'];
      el.innerHTML = String(html`${note(msg[0], html`<b>${msg[1]}</b>${g.expiry ? html`<br>ایکسپائری: ${n(g.expiry)}` : ''}`, msg[0] === 'ok' ? 'tick' : 'khatra')}${exp ? note('bad', 'اس ڈبے کی ایکسپائری گزر چکی ہے۔ فارماسسٹ سے پوچھیں۔') : ''}`); speak(msg[1]);
    },
  },
}));

screen('asli', () => ({
  title: 'اصلی یا نقلی دوا', help: 'دوا اصلی ہے یا نقلی، یہ حکومت کی ایپ محفوظ دوا بتاتی ہے۔', p: ['Error prevention: app khud asli naqli ka faisla nahi karti'],
  body: html`${note('ok', html`<b>حکومت کی ایپ: محفوظ دوا <bdi>(Mehfooz Dawa)</bdi></b><br>یہ ڈریپ <bdi>(DRAP)</bdi> کی سرکاری ایپ ہے۔ ڈبے کا چوکور بارکوڈ سکین کرنے پر بتاتی ہے کہ دوا رجسٹرڈ ہے یا نہیں، اور اس کی سرکاری قیمت کیا ہے۔`)}
    <ol class="bul"><li>${n(1)} <span>اپنے فون کا Play Store یا App Store کھولیں۔</span></li><li>${n(2)} <span>وہاں <bdi><b>Mehfooz Dawa</b></bdi> لکھ کر ڈھونڈیں۔ بنانے والے کا نام دیکھ لیں کہ سرکاری ہے۔</span></li><li>${n(3)} <span>ڈبے کا چوکور بارکوڈ سکین کریں۔</span></li></ol>
    <h2>خریدتے وقت دیکھیں</h2><ul class="bul"><li>${ic('dabba')}<span>ڈبہ بند ہو، سیل ٹوٹی نہ ہو۔</span></li><li>${ic('calendar')}<span>ڈبے اور پتے دونوں پر ایکسپائری ایک ہی ہو۔</span></li><li>${ic('kaghaz')}<span>رسید ضرور لیں، بیچ نمبر کے ساتھ۔</span></li></ul>
    ${note('bad', 'شک ہو تو دوا نہ لیں۔ ڈبہ اور رسید سنبھال کر رکھیں اور فارماسسٹ یا ڈاکٹر کو دکھائیں۔')}<small>ہماری ایپ خود یہ فیصلہ نہیں کر سکتی کہ دوا اصلی ہے یا نقلی۔</small>`,
}));

pscreen('expiry', (p, meds) => {
  const list = live(meds).filter((m) => m.expiry).sort((a, b) => (a.expiry < b.expiry ? -1 : 1)); const none = live(meds).filter((m) => !m.expiry);
  return { title: 'ایکسپائری', help: 'جس دوا پر لال نشان ہے اس کی تاریخ گزر گئی۔ فارماسسٹ سے پوچھیں۔', p: ['Visibility: laal rang + lafz + nishan', 'Accessibility: sirf rang par bharosa nahi'],
    body: html`${list.length ? html`<ul class="list">${list.map((m) => html`<li class="item" style="${isExpired(m) ? 'border-color:#B3261E;background:#FCEBE9' : ''}">${mainPhoto(m, 'sm')}<div><b>${label(m)}</b><br>${day(m.expiry)} ${n(m.expiry.slice(0, 4))}<br>${isExpired(m) ? html`<span class="tag bad">گزر گئی</span> فارماسسٹ سے پوچھیں` : ''}</div></li>`)}</ul>` : empty('calendar', 'کسی دوا کی ایکسپائری نہیں لکھی', 'دوا بدلیں، پھر "اور تفصیل" میں ڈبے پر لکھی EXP کی تاریخ لکھیں۔')}${none.length && list.length ? html`<h3>ان کی تاریخ نہیں لکھی</h3><ul class="list">${none.map((m) => html`<li class="item">${mainPhoto(m, 'sm')}<div>${label(m)}</div></li>`)}</ul>` : ''}`,
    foot: link(`#/badlo/${p.id}`, 'دوا بدلیں', { icon: 'qalam', ext: false }) };
});

pscreen('khatam', (p, meds) => {
  const list = live(meds).filter((m) => FORMS[m.form].count);
  return { title: 'دوا کتنی بچی', help: 'ہر دوا کتنے دن کی بچی ہے۔ 3 دن کی بچے تو فارمیسی کو پیغام بھیجیں۔', p: ['Feedback: Le li par ginti khud kam', 'Error prevention: khatam hone se 3 din pehle batana'],
    body: html`${list.length ? html`<ul class="list">${list.map((m) => { const left = daysLeft(m, p); const low = isLow(m, p); return html`<li class="item" style="${low ? 'border-color:#7A5200;background:#FFF3CF' : ''}">${mainPhoto(m, 'sm')}<div><b>${label(m)}</b><br>${m.stock == null ? 'گنتی نہیں لکھی' : html`${n(numText(m.stock))} ${FORMS[m.form].many}${left !== null ? html`، ${n(left)} دن کی` : ''}`}</div><div class="row wide">${btn('gin', m.stock == null ? 'گنتی لکھیں' : 'نیا پتا آیا', { icon: 'jama', cls: 'mini', data: { id: m.id } })}${low ? btn('mangao', 'فارمیسی کو تصویر بھیجیں', { icon: 'whatsapp', cls: 'mini', data: { id: m.id } }) : ''}</div></li>`; })}</ul>` : empty('patta', 'گننے والی کوئی دوا نہیں', 'گولی اور کیپسول کی گنتی ہو سکتی ہے۔')}
      ${link(maps('pharmacy near me'), 'قریبی فارمیسی نقشے پر', { icon: 'naqsha', cls: 'wide' })}<small>گنتی اندازہ ہے۔ دوا ختم ہونے سے پہلے ایک بار خود بھی گن لیں۔</small>`,
    on: {
      async gin({ id }) { const m = db.med(id); const r = await ask({ i: 'patta', title: 'اب گھر میں کل کتنی ہیں؟', body: field('s', FORMS[m.form].many, '', 'type="number" inputmode="numeric" min="0" max="2000"'), yes: 'لکھ دیں', no: 'رہنے دیں' }); const v = parseInt(r?.s, 10); if (v >= 0) { await db.saveMed({ ...m, stock: v }); refresh(); toast('گنتی لکھ دی'); } },
      async mangao({ id }) { const m = db.med(id); const text = `السلام علیکم، یہ دوا چاہیے${m.name ? `: ${m.name}` : ''}۔ کیا آپ کے پاس ہے؟`; const b = await db.blob(m.box ?? m.pill); if (b) await share(b, 'dawai.jpg', text); else open(wa(text), '_blank', 'noopener'); },
    } };
});

let plan = null;
pscreen('parchi', (p, meds) => {
  const list = live(meds); if (plan?.pid !== p.id) plan = { pid: p.id, pick: {} };
  const o = [{ v: 'jari', t: 'جاری', i: 'tick' }, { v: 'badli', t: 'بدلی', i: 'qalam' }, { v: 'band', t: 'بند', i: 'nahi' }];
  return { title: 'نئی پرچی آئی', help: 'نئی پرچی دیکھیں۔ ہر پرانی دوا کے لیے بتائیں: جاری ہے، بدلی ہے، یا بند ہے۔', p: ['Error prevention: har purani dawai ka faisla zaroori', 'Visibility: Nayi aur Badli ka nishan 7 din tak card par'],
    body: html`<p>نئی پرچی سامنے رکھیں اور ہر پرانی دوا کا بتائیں۔ یقین نہ ہو تو ڈاکٹر یا فارماسسٹ سے پوچھیں۔</p>${list.length ? list.map((m) => html`<section class="group"><div class="item">${mainPhoto(m, 'sm')}<div><b>${label(m)}</b></div></div>${choice(`f-${m.id}`, o, plan.pick[m.id] ?? null, { cls: 'three-up' })}</section>`) : note('ok', 'کوئی پرانی دوا نہیں۔ سیدھا نئی دوا لکھیں۔')}`,
    foot: btn('aage', 'آگے', { icon: 'aage', cls: 'main big' }),
    on: { ...Object.fromEntries(list.map((m) => [`f-${m.id}`, ({ v }) => { plan.pick[m.id] = v; refresh(); }])),
      async aage() {
        const miss = list.find((m) => !plan.pick[m.id]); if (miss) return showError(`${miss.name || FORMS[miss.form].name} کے لیے بتائیں: جاری، بدلی یا بند؟`);
        const stop = list.filter((m) => plan.pick[m.id] === 'band'); const edit = list.filter((m) => plan.pick[m.id] === 'badli');
        if (stop.length && !(await ask({ i: 'nahi', title: html`${n(stop.length)} دوا بند کریں؟`, text: stop.map((m) => m.name || FORMS[m.form].name).join('، '), body: note('warn', 'صرف وہی بند کریں جو ڈاکٹر نے بند کرنے کو کہا ہے۔'), yes: 'بند کریں', no: 'واپس', bad: true }))) return undefined;
        for (const m of stop) await db.saveMed({ ...m, status: 'band', bandAt: medDay() });
        plan = null; if (edit.length) return startDraft({ patientId: p.id, meds: edit.map((m) => structuredClone(m)), to: 'naya/bas' });
        const r = await ask({ i: 'nayi', title: 'نئی پرچی میں کوئی نئی دوا ہے؟', yes: 'نئی دوا لکھیں', no: 'نہیں، بس' }); return r ? startDraft({ patientId: p.id }) : go(`card/${p.id}`, true);
      } } };
});

pscreen('band', (p, meds) => {
  const list = meds.filter((m) => m.status === 'band'); const over = meds.filter((m) => m.status !== 'band' && isDone(m));
  const row = (m, t) => html`<li class="item">${mainPhoto(m, 'sm')}<div><b>${label(m)}</b><br><small>${t}</small></div>${m.status === 'band' ? btn('phir', 'دوبارہ جاری', { icon: 'wapas', cls: 'mini', data: { id: m.id } }) : ''}</li>`;
  return { title: 'بند دوائیں', help: 'یہ دوائیں بند ہیں۔ دوبارہ شروع کرنے سے پہلے ڈاکٹر سے پوچھیں۔', p: ['Error prevention: band dawai card se alag rehti hai'],
    body: list.length || over.length ? html`${note('warn', 'دوبارہ شروع کرنے سے پہلے ڈاکٹر سے پوچھیں۔', 'doctor')}<ul class="list">${list.map((m) => row(m, html`${day(m.bandAt)} کو بند ہوئی`))}${over.map((m) => row(m, html`کورس ${day(lastDay(m))} کو پورا ہوا`))}</ul>` : empty('tick', 'کوئی دوا بند نہیں', 'نئی پرچی آنے پر جو دوا بند کریں گے وہ یہاں آئے گی۔'),
    on: { async phir({ id }) { if (await ask({ i: 'doctor', title: 'ڈاکٹر نے دوبارہ شروع کرنے کو کہا ہے؟', yes: 'ہاں، ڈاکٹر نے کہا ہے', no: 'نہیں، پہلے پوچھوں گا' })) startDraft({ patientId: p.id, meds: [{ ...structuredClone(db.med(id)), status: 'jari' }], to: 'naya/bas' }); } } };
});

screen('antibiotic', () => ({
  title: 'اینٹی بائیوٹک', help: 'اینٹی بائیوٹک صرف ڈاکٹر کے کہنے پر لیں۔', p: ['Simplicity: 4 baatein, har ek ke saath nishan'],
  body: html`<p>بلا ضرورت یا غلط اینٹی بائیوٹک لینے سے جراثیم ڈھیٹ ہو جاتے ہیں۔ پھر ضرورت کے وقت دوا اثر نہیں کرتی۔</p>
    <ul class="bul"><li>${ic('doctor')}<span>صرف ڈاکٹر کی پرچی پر لیں، میڈیکل سٹور کے مشورے پر نہیں۔</span></li><li>${ic('calendar')}<span>جتنے دن ڈاکٹر نے کہا، اتنے دن لیں۔ پہلے روکنا ہو تو ڈاکٹر سے پوچھیں۔</span></li><li>${ic('log')}<span>اپنی دوا کسی اور کو نہ دیں، دوسرے کی خود نہ لیں۔</span></li><li>${ic('patta')}<span>پچھلی دفعہ کی بچی ہوئی دوا خود سے شروع نہ کریں۔</span></li></ul>
    ${note('ok', 'کارڈ بناتے وقت "گنے ہوئے دن" چنیں۔ آخری دن تک ایپ یاد دلائے گی، پھر دوا خود کارڈ سے ہٹ جائے گی۔', 'card')}${link('tel:1123', 'مفت ڈاکٹر سے پوچھیں: 1123', { icon: 'phone', cls: 'wide', ext: false })}`,
}));

/* ================= doctor ================= */
pscreen('safha', async (p, meds) => {
  const c = await draw.doctorSheet(meds, p, { logs: db.data.logs, bp: db.items('bp', p.id), sugar: db.items('sugar', p.id), pains: db.items('takleef', p.id) });
  const u = URL.createObjectURL(await draw.toBlob(c));
  return { title: 'ڈاکٹر کے پاس جانا', help: 'یہ ایک صفحہ ڈاکٹر کو دکھائیں۔ اس میں سب دوائیں، 30 دن کا چارٹ، تکلیف اور 4 سوال ہیں۔', p: ['Simplicity: sab kuch ek safhe par', 'Visibility: BP aur sugar sirf number, koi faisla nahi'],
    body: html`<img class="sheet-img" src="${u}" alt="ڈاکٹر کے لیے صفحہ: دوائیں، چارٹ، بی پی، شوگر، تکلیف اور سوال"><h2>ڈاکٹر سے یہ 4 باتیں ضرور پوچھیں</h2><ol class="bul">${draw.QUESTIONS.map((q, i) => html`<li>${n(i + 1)} <span>${q}</span></li>`)}</ol><div class="tiles">${door(`#/takleef/${p.id}`, 'lafz', 'تکلیف لکھیں')}${door(`#/naap/${p.id}`, 'dil', 'بی پی اور شوگر لکھیں')}</div>`,
    foot: html`${btn('chhaap', 'پرنٹ', { icon: 'print', cls: 'main big' })}${btn('wa', 'واٹس ایپ', { icon: 'whatsapp' })}`,
    on: { chhaap: () => draw.print([c], false), wa: async () => share(await draw.toBlob(c), 'doctor-safha.png', 'ڈاکٹر کے لیے') }, after: () => () => URL.revokeObjectURL(u) };
});

pscreen('hafta', (p, meds) => {
  const t = medDay(); const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)); const list = meds.filter((m) => m.freq !== 'prn' && days.some((d) => runsOn(m, d))); let took = 0; let due = 0;
  const rows = list.map((m) => html`<section class="group"><div class="item" style="border:0;padding:0">${mainPhoto(m, 'sm')}<b>${label(m)}</b></div><div class="dots"><span></span>${days.map((d) => html`<span class="d">${n(parseDate(d).getDate())}</span>`)}${slotsOf(p).filter((s) => dosesOf(m, p)[s] > 0).map((s) => html`<b><span class="tag" style="background:${SLOTS[s].bg};color:${SLOTS[s].ink};padding:4px 8px">${ic(SLOTS[s].icon)}</span></b>${days.map((d) => { if (!runsOn(m, d)) return html`<span></span>`; const { is, log } = state(m, s, d, p); if (is === 'li') { took++; due++; } if (is === 'chhooti') due++; const word = { li: 'لی', chhooti: log?.reason ? REASONS[log.reason] : 'چھوٹی', abhi: 'ابھی', baad: 'آنے والی', na: 'کارڈ سے پہلے' }[is]; return is === 'chhooti' ? html`<button type="button" class="cell ${log?.reason ? 'wajah' : 'chhooti'}" data-act="wajah" data-m="${m.id}" data-s="${s}" data-d="${d}" data-say="${word}" aria-label="${SLOTS[s].name} ${d}: ${word}">${ic(log?.reason ? 'lafz' : 'nahi')}</button>` : html`<span class="cell ${is}" role="img" aria-label="${SLOTS[s].name} ${d}: ${word}">${is === 'li' ? ic('tick') : ''}</span>`; })}`)}</div></section>`);
  return { title: 'ہفتہ وار چارٹ', help: 'ہرا نشان مطلب دوا لی۔ لال نشان مطلب چھوٹ گئی۔ لال پر دبا کر وجہ لکھیں۔', p: ['Visibility: 7 din ek nazar mein', 'Accessibility: rang ke saath tick ya kaata', 'Feedback: wajah likhte hi nishan badalta hai'],
    body: list.length ? html`<div class="stat"><div>لی گئی خوراکیں<br><span class="big-n">${raw(String(took))}/${raw(String(due))}</span></div><div class="bul" style="gap:0"><span style="display:flex;gap:8px;align-items:center"><span class="cell li" style="width:34px">${ic('tick')}</span> لی</span><span style="display:flex;gap:8px;align-items:center"><span class="cell chhooti" style="width:34px">${ic('nahi')}</span> چھوٹی</span></div></div>${rows}${note('warn', 'چھوٹی ہوئی دوا کا کیا کرنا ہے، یہ ڈاکٹر یا فارماسسٹ سے پوچھیں۔', 'doctor')}${link('tel:1123', 'مفت ڈاکٹر: 1123', { icon: 'phone', cls: 'wide', ext: false })}` : empty('chart', 'ابھی چارٹ خالی ہے', 'دوا لینا شروع ہوگی تو یہاں نظر آئے گا۔'),
    on: { async wajah({ m, s, d }) { await askReason(db.med(m), s, d); refresh(); } } };
});

const READ = { bp: 'بی پی', sugar: 'شوگر', bukhar: 'بخار', wazan: 'وزن' };
pscreen('naap', (p, meds, kind = 'bp') => {
  const list = db.items(kind, p.id); const num = (a, t, h = '') => field(a, t, '', 'type="number" inputmode="decimal" step="any" min="1" max="999"', h);
  const show = (r) => (kind === 'bp' ? `${r.up}/${r.down}` : r.v); const unit = { bp: 'mmHg', sugar: 'mg/dL', bukhar: '°F', wazan: 'kg' }[kind];
  return { title: 'بی پی، شوگر، بخار', help: 'مشین پر جو نمبر آیا وہ لکھیں۔ یہ نمبر ڈاکٹر دیکھے گا۔', p: ['Error prevention: app number ko theek ya kharab nahi kehti', 'Simplicity: sirf number aur waqt'],
    body: html`${choice('kya', Object.entries(READ).map(([v, t]) => ({ v, t })), kind)}
      ${kind === 'bp' ? html`<div class="row">${num('up', 'اوپر والا')}${num('down', 'نیچے والا')}</div>` : num('v', READ[kind], unit)}${kind === 'sugar' ? choice('kab', [{ v: 'khali', t: 'خالی پیٹ' }, { v: 'baad', t: 'کھانے کے بعد' }], db.get('sugarkab')) : ''}
      ${btn('likho', 'لکھ دیں', { icon: 'tick', cls: 'main wide' })}<small>ایپ یہ نہیں بتاتی کہ نمبر ٹھیک ہے یا نہیں۔ یہ ڈاکٹر بتائے گا۔</small>
      ${list.length ? html`<h2>پچھلے نمبر</h2><table class="table"><tr><th>نمبر</th><th>کب</th><th></th></tr>${list.slice(0, 30).map((r) => html`<tr><td><b>${n(show(r))}</b> <small>${n(unit)} ${r.kab === 'khali' ? 'خالی پیٹ' : r.kab === 'baad' ? 'کھانے کے بعد' : ''}</small></td><td>${day(dateStr(new Date(r.at)))}، ${n(clock(r.at))}</td><td><button type="button" class="rnd" style="width:56px;height:56px;box-shadow:none" data-act="mitao" data-id="${r.id}" aria-label="مٹائیں">${ic('mitao')}</button></td></tr>`)}</table>` : ''}`,
    on: {
      kya: ({ v }) => go(`naap/${p.id}/${v}`, true), async kab({ v }) { const keep = $('[name=v]').value; await db.set('sugarkab', v); await refresh(); $('[name=v]').value = keep; },
      async likho() { const g = (k) => parseFloat($(`[name=${k}]`)?.value); let row; if (kind === 'bp') { row = { up: g('up'), down: g('down') }; if (!(row.up > 0 && row.down > 0)) return showError('مشین کے دونوں نمبر لکھیں، اوپر والا اور نیچے والا۔'); if (row.down >= row.up) return showError('اوپر والا نمبر بڑا ہوتا ہے۔ مشین دوبارہ دیکھ کر لکھیں۔'); } else { row = { v: g('v'), ...(kind === 'sugar' ? { kab: db.get('sugarkab') } : {}) }; if (!(row.v > 0)) return showError('مشین پر جو نمبر آیا وہ لکھیں۔'); } await db.saveItem(kind, { ...row, patientId: p.id }); refresh(); return toast('نمبر لکھ دیا'); },
      mitao: (x) => dropWithUndo(x.id),
    } };
});
export async function dropWithUndo(id) { const r = db.data.items.find((i) => i.id === id); await db.dropItem(id); refresh(); toast('مٹا دیا', { undo: async () => { await db.saveItem(r.type, r); refresh(); } }); }

let pain = { text: '', voice: null };
pscreen('takleef', (p) => ({
  title: 'تکلیف لکھیں یا بولیں', help: 'دوا کے بعد کوئی تکلیف ہوئی ہو تو یہاں لکھیں یا بولیں، تاکہ ڈاکٹر کو بتانا یاد رہے۔', p: ['Accessibility: likhna na aaye to awaaz'],
  body: html`<label class="field"><span>کیا تکلیف ہوئی؟</span><textarea name="text" maxlength="400" placeholder="جیسے: چکر آیا، پیٹ میں درد">${pain.text}</textarea></label><p style="text-align:center">یا بول کر بتائیں</p>${recBox(pain.voice)}${btn('likho', 'محفوظ کریں', { icon: 'tick', cls: 'main wide' })}
    ${note('bad', html`سانس میں تکلیف، بے ہوشی، یا چہرے کی سوجن ہو تو ابھی <a href="tel:1122">${n(1122)}</a> کو کال کریں۔`)}
    ${db.items('takleef', p.id).length ? html`<h2>پہلے لکھی ہوئی</h2><ul class="list">${db.items('takleef', p.id).map((r) => html`<li class="item"><div>${r.text || 'آواز میں'}<br><small>${day(dateStr(new Date(r.at)))}، ${n(clock(r.at))}</small></div>${r.voice ? btn('bolo', 'سنیں', { icon: 'sunein', cls: 'mini', data: { v: r.voice } }) : ''}${btn('mitao', 'مٹائیں', { icon: 'mitao', cls: 'mini red', data: { id: r.id } })}</li>`)}</ul>` : ''}`,
  input: (_, v) => { pain.text = v; },
  on: { ...recActs((id) => { pain.voice = id; }, () => pain.voice), bolo: ({ v }) => talk({ voice: v }), mitao: (x) => dropWithUndo(x.id),
    async likho() { if (!pain.text.trim() && !pain.voice) return showError('تکلیف لکھیں یا ریکارڈ کریں، پھر محفوظ کریں۔'); await db.saveItem('takleef', { patientId: p.id, text: pain.text.trim(), voice: pain.voice }); pain = { text: '', voice: null }; refresh(); return toast('محفوظ ہو گیا۔ یہ ڈاکٹر والے صفحے پر آئے گا۔'); } },
}));

pscreen('tareekh', (p) => {
  const a = p.next ?? {}; const e = a.day && { day: a.day, t: a.t || '09:00', title: 'Doctor ki tareekh', before: [1440, 120] };
  return { title: 'اگلی تاریخ', help: 'ڈاکٹر کے پاس اگلی دفعہ کب جانا ہے؟ تاریخ لکھیں اور کیلنڈر میں ڈالیں۔', p: ['Error prevention: ek din aur 2 ghante pehle yaad dehani'],
    body: html`${field('day', 'کس دن جانا ہے؟', a.day ?? '', 'type="date"')}${field('t', 'کس وقت؟', a.t ?? '', 'type="time"')}${field('where', 'کہاں؟', a.where ?? '', 'type="text" maxlength="60"')}${a.day ? note('ok', html`<b>${fullDay(a.day)}</b>${a.t ? html`، ${time(a.t)}` : ''}${a.where ? html`<br>${a.where}` : ''}`, 'calendar') : ''}${e ? link(googleLink(e), 'گوگل کیلنڈر میں ڈالیں', { icon: 'calendar', cls: 'wide' }) : ''}<p>ساتھ لے جائیں: سب دواؤں کے ڈبے، پرانی رپورٹیں، اور <a href="#/safha/${p.id}">ڈاکٹر والا صفحہ</a>۔</p>`,
    foot: btn('ics', 'کیلنڈر میں ڈالیں', { icon: 'calendar', cls: 'main big' }),
    async change(k, v) { await db.savePatient({ ...p, next: { ...a, [k]: v } }); refresh(); }, on: { ics: () => (!e ? showError('پہلے لکھیں کہ کس دن جانا ہے۔') : download(new Blob([ics([e])], { type: 'text/calendar' }), 'doctor-tareekh.ics')) } };
});

pscreen('report', (p) => {
  const list = db.items('report', p.id);
  return { title: 'ٹیسٹ کی رپورٹیں', help: 'خون کے ٹیسٹ یا ایکسرے کی رپورٹ کی تصویر یہاں محفوظ کریں۔', p: ['Visibility: nayi report sab se oopar'],
    body: list.length ? html`<ul class="list">${list.map((r) => html`<li class="item"><button type="button" class="shot has" style="min-height:0;width:100px;height:120px;flex:none" data-act="dekho" data-b="${r.blob}" aria-label="رپورٹ بڑی کریں"><img data-blob="${r.blob}" alt="رپورٹ" style="height:120px"></button><div><b>${r.name || 'رپورٹ'}</b><br><small>${day(dateStr(new Date(r.at)))}</small></div><div class="row wide">${btn('bhejo', 'بھیجیں', { icon: 'whatsapp', cls: 'mini', data: { b: r.blob } })}${btn('mitao', 'مٹائیں', { icon: 'mitao', cls: 'mini red', data: { id: r.id } })}</div></li>`)}</ul>` : empty('tasveer', 'ابھی کوئی رپورٹ نہیں', 'کاغذ گم ہو جاتے ہیں، تصویر نہیں۔ رپورٹ کی تصویر کھینچ کر یہاں رکھیں۔'),
    foot: btn('nayi', 'رپورٹ کی تصویر کھینچیں', { icon: 'camera', cls: 'main big' }),
    on: { async nayi() { const id = await takePhoto(true, 1600); if (!id) return; const r = await ask({ i: 'kaghaz', title: 'یہ کس چیز کی رپورٹ ہے؟', body: field('nm', 'نام', '', 'type="text" maxlength="50"', 'جیسے: خون کا ٹیسٹ، ایکسرے'), yes: 'محفوظ کریں', no: 'بغیر نام کے' }); await db.saveItem('report', { patientId: p.id, blob: id, name: r?.nm?.trim() ?? '' }); refresh(); toast('رپورٹ محفوظ ہو گئی'); },
      async dekho({ b }) { await ask({ title: 'رپورٹ', body: html`<img class="sheet-img" src="${await db.url(b)}" alt="رپورٹ">`, no: 'بند کریں' }); }, async bhejo({ b }) { await share(await db.blob(b), 'report.jpg', 'رپورٹ'); }, mitao: (x) => dropWithUndo(x.id) } };
});

pscreen('maloomat', (p) => ({
  title: 'مدد کی معلومات', help: 'گھر والوں کا نمبر، بلڈ گروپ اور الرجی لکھیں۔ یہ مدد والی سکرین پر آئے گا۔', p: ['Error prevention: number ghalat ho to batata hai', 'Visibility: yehi maloomat Madad screen par'],
  body: html`<h2>گھر والوں کے نمبر</h2>${p.contacts.length ? html`<ul class="list">${p.contacts.map((c, i) => html`<li class="item">${ic('phone')}<div><b>${c.name}</b><br>${n(c.phone)}</div>${btn('hatao', 'ہٹائیں', { icon: 'mitao', cls: 'mini red', data: { i } })}</li>`)}</ul>` : ''}
    ${p.contacts.length < 3 ? html`${field('cn', 'نام', '', 'type="text" maxlength="30"', 'جیسے بیٹا، بیٹی')}${field('cp', 'موبائل نمبر', '', 'type="tel" maxlength="15" placeholder="0300 1234567"')}${btn('jorna', 'نمبر محفوظ کریں', { icon: 'jama', cls: 'wide' })}` : ''}
    <h2>بلڈ گروپ</h2>${choice('blood', ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((v) => ({ v, t: html`<bdi>${v}</bdi>` })), p.blood, { cls: 'three-up' })}${field('allergy', 'کس دوا یا چیز سے الرجی ہے؟', p.allergy, 'type="text" maxlength="80"')}`,
  foot: link(`#/madad/${p.id}`, 'مدد والی سکرین دیکھیں', { icon: 'madad', ext: false }),
  async change(k, v) { if (k === 'allergy') { await db.savePatient({ ...p, allergy: v.trim() }); toast('محفوظ ہو گیا'); } },
  on: { async blood({ v }) { await db.savePatient({ ...p, blood: p.blood === v ? '' : v }); refresh(); }, async hatao({ i }) { const old = p.contacts; await db.savePatient({ ...p, contacts: old.filter((_, k) => k !== Number(i)) }); refresh(); toast('نمبر ہٹا دیا', { undo: async () => { await db.savePatient({ ...db.patient(p.id), contacts: old }); refresh(); } }); },
    async jorna() { const name = $('[name=cn]').value.trim(); const phone = $('[name=cp]').value.replace(/[^\d+]/g, ''); if (!name) return showError('نام لکھیں، جیسے بیٹا یا بیٹی۔'); if (!/^(\+92|92|0)\d{9,10}$/.test(phone)) return showError('نمبر پورا نہیں ہے۔ جیسے 03001234567 لکھیں۔'); await db.savePatient({ ...p, contacts: [...p.contacts, { name, phone }] }); refresh(); return toast('نمبر محفوظ ہو گیا'); } },
}));

/* ================= print ================= */
const preview = (name, title, help, make, { land = false, note: nt = '', printable = true } = {}) => pscreen(name, async (p, meds) => {
  if (!live(meds).length) return { title, help, body: empty('card', 'کارڈ میں کوئی چلتی دوا نہیں', 'پہلے دوا لکھیں۔') };
  const cs = await make(meds, p); const us = await Promise.all(cs.map(async (c) => URL.createObjectURL(await draw.toBlob(c))));
  return { title, help, p: ['Consistency: rang, nishan aur tarteeb wohi jo card par', 'Visibility: print se pehle tasveer nazar aati hai'], body: html`${nt ? html`<p>${nt}</p>` : ''}${us.map((u) => html`<img class="sheet-img" src="${u}" alt="${title}">`)}`,
    foot: html`${printable ? btn('chhaap', 'پرنٹ', { icon: 'print', cls: 'main big' }) : btn('rakho', 'تصویر محفوظ کریں', { icon: 'tasveer', cls: 'main big' })}${btn('wa', 'واٹس ایپ', { icon: 'whatsapp' })}`,
    on: { chhaap: () => draw.print(cs, land), async rakho() { download(await draw.toBlob(cs[0]), `${name}.png`); toast('تصویر ڈاؤن لوڈ ہو گئی۔ گیلری سے اسے لاک سکرین پر لگائیں۔', { seconds: 7 }); }, async wa() { for (const c of cs) await share(await draw.toBlob(c), `${name}.png`, title); } }, after: () => () => us.forEach((u) => URL.revokeObjectURL(u)) };
});
preview('chhaap', 'کارڈ پرنٹ کریں', 'یہ کارڈ کاغذ پر چھاپ کر دیوار یا فریج پر لگا دیں۔', (m, p) => draw.printCards(m, p), { land: true, note: 'رنگین پرنٹ بہتر ہے۔ پرنٹر نہ ہو تو تصویر واٹس ایپ پر پرنٹ والے کو بھیج دیں۔' });
preview('sticker', 'ڈبوں کے سٹیکر', 'یہ لیبل چھاپ کر کاٹیں اور ہر دوا کے ڈبے پر لگائیں۔', (m, p) => draw.stickers(m, p), { note: 'کاغذ پر چھاپیں، لکیر سے کاٹیں، اور ہر ڈبے پر اس کا لیبل ٹیپ سے لگائیں۔' });
preview('wallpaper', 'لاک سکرین کی تصویر', 'یہ تصویر فون کی لاک سکرین پر لگائیں۔', async (m, p) => [await draw.wallpaper(m, p)], { printable: false, note: 'اوپر گھڑی کی جگہ خالی ہے۔ مریض کا نام اس میں نہیں ہے۔' });

pscreen('qr', async (p, meds) => {
  const list = live(meds); if (!list.length) return { title: 'کیو آر کوڈ', help: '', body: empty('qr', 'کارڈ میں کوئی چلتی دوا نہیں', 'پہلے دوا لکھیں۔') };
  const groups = []; for (let i = 0; i < list.length; i += 10) groups.push(list.slice(i, i + 10));
  const cs = await Promise.all(groups.map((g, i) => draw.qrCanvas(qrcode, `${location.origin}${location.pathname}#k=${packMeds(g)}`, groups.length > 1 ? `پرائیویٹ ڈاکٹر ${i + 1}/${groups.length}` : 'پرائیویٹ ڈاکٹر'))); const us = await Promise.all(cs.map(async (c) => URL.createObjectURL(await draw.toBlob(c))));
  return { title: 'کیو آر کوڈ', help: 'کوئی بھی اس کوڈ کو فون کے کیمرے سے سکین کرے تو کارڈ کھل جائے گا۔', p: ['Visibility: QR mein kya hai aur kya nahi, saaf likha hai'],
    body: html`<p>اسے کارڈ کے پیچھے لگائیں۔ ڈاکٹر یا نرس کیمرے سے سکین کریں تو دواؤں کی فہرست کھل جائے گی۔</p>${us.map((u) => html`<img class="sheet-img" src="${u}" alt="کارڈ کا کیو آر کوڈ" style="max-width:420px;margin-inline:auto">`)}${note('warn', 'کوڈ میں دوا کا نام، مقدار اور وقت ہے۔ مریض کا نام، تصویر اور آواز نہیں ہے۔ جس کے پاس کوڈ ہو وہ دوائیں دیکھ سکتا ہے۔', 'lock')}`,
    foot: html`${btn('chhaap', 'پرنٹ', { icon: 'print', cls: 'main big' })}${btn('wa', 'واٹس ایپ', { icon: 'whatsapp' })}`, on: { chhaap: () => draw.print(cs, false), async wa() { for (const c of cs) await share(await draw.toBlob(c), 'dawai-qr.png', 'پرائیویٹ ڈاکٹر'); } }, after: () => () => us.forEach((u) => URL.revokeObjectURL(u)) };
});
screen('qrcard', (code) => {
  const r = unpackMeds(code); if (!r) return { title: 'کارڈ نہیں کھلا', help: 'یہ کوڈ ادھورا ہے۔ دوبارہ سکین کریں۔', back: () => go('home', true), body: empty('qr', 'یہ کوڈ ادھورا یا خراب ہے', 'کارڈ والے کوڈ کو دوبارہ، سیدھا اور قریب سے سکین کریں۔'), foot: link('#/home', 'ہوم', { icon: 'ghar', ext: false }) };
  const today = medDay(); const meds = r.meds.map((m, i) => ({ ...m, id: `q${i}`, status: 'jari', start: '2000-01-01', addedAt: 0, demo: r.demo })).filter((m) => !m.until || m.until >= today); const p = { id: 'qr', name: '', times: {}, contacts: [], demo: r.demo };
  return { title: 'دوا کا کارڈ', help: 'یہ کارڈ کیو آر کوڈ سے کھلا ہے۔', back: () => go('home', true), p: ['Consistency: QR se khula card bhi wohi andaz'], body: html`${cardBody(meds, p)}${note('warn', 'یہ کارڈ اس وقت کا ہے جب کوڈ بنا تھا۔ بعد میں دوا بدلی ہو تو یہاں نظر نہیں آئے گی۔')}`,
    foot: btn('rakho', 'اپنے فون میں کارڈ بنائیں', { icon: 'jama', cls: 'main big' }), on: { rakho: async () => { history.replaceState(null, '', '#/home'); await startDraft({ meds: meds.map(({ id, status, start, addedAt, demo, until, ...m }) => ({ ...m, id: emptyMed().id, start: null, forever: until ? false : m.freq === 'prn' ? null : true, days: until ? Math.round((parseDate(until) - parseDate(today)) / 86400000) + 1 : null })) }); } } };
});
export { back, currentSlot, printCard, voice };
