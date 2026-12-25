// Qadam 1: ek screen, ek sawal. Qadam 2: ek waqt mein ek dawai ki tasdeeq.
import * as db from '../db.js';
import * as voice from '../voice.js';
import { DAY_SLOTS, FOODS, FORMS, INJ_UNITS, PURPOSES, SLOTS, TIPS, WEEKDAYS, addDays, doseWords, emptyMed, isActive, lastDay, medDay, nameKey, numText, parseGS1, problems } from '../core.js';
import { go, refresh, render, screen, showError, talk } from '../app-core.js';
import { $, ask, btn, choice, day, door, empty, field, food, html, ic, mainPhoto, medName, n, note, photo, pills, raw, slotVars, speak, takePhoto, toast } from '../ui.js';
import { canScan, scan } from '../scan.js';

const D = () => db.get('draft');
const cur = () => D().meds[D().cur];
const save = () => db.set('draft', D());
const put = async (patch) => { Object.assign(cur(), patch, { ok: false }); await save(); };
const STEPS = ['naam', 'dawai', 'waqt', 'khana', 'din', 'awaaz'];

export async function startDraft({ patientId = null, meds = [emptyMed()], to = patientId ? 'naya/dawai' : 'naya/naam' } = {}) {
  await db.set('draft', { patientId, name: patientId ? db.patient(patientId).name : '', meds, cur: 0, fix: false, at: Date.now() });
  go(to);
}
export async function newCard(patientId) {
  if (D() && hasWork(D())) {
    const r = await ask({ i: 'qalam', title: 'ایک کارڈ ادھورا ہے', text: D().name ? `یہ کارڈ ${D().name} کا ہے۔ اسی کو پورا کریں؟` : 'اسی کو پورا کریں؟', yes: 'وہی جاری رکھیں', no: 'واپس', body: html`<button type="button" class="btn red" data-r="naya"><span>ادھورا مٹا کر نیا بنائیں</span></button>` });
    if (r === true) return resume();
    if (r !== 'naya') return undefined;
  }
  return startDraft({ patientId });
}
const hasWork = (d) => Boolean(d.name || d.meds.length > 1 || d.meds[0]?.name || d.meds[0]?.box || d.meds[0]?.form);
export const openDraft = () => (D() && hasWork(D()) ? D() : null);
export function resume() {
  const d = D(); if (!d) return go('home');
  if (!d.name) return go('naya/naam');
  const p = problems(cur())[0]; return go(`naya/${p ? p[0] : 'bas'}`);
}

/* ---------- har sawal ---------- */
const ASK = {
  naam() {
    const d = D(); const others = db.data.patients;
    return {
      title: 'مریض کا نام', help: 'مریض کا نام لکھیں۔ پھر نیچے ہرا بٹن، آگے، دبائیں۔',
      body: html`<h2 class="q">یہ کارڈ کس کے لیے ہے؟</h2>
        <div data-p="Error prevention: naam ke baghair aage nahi">${field('naam', 'مریض کا نام', d.patientId ? '' : d.name, 'type="text" enterkeyhint="next" maxlength="40"', 'جیسے امی، ابا، دادی')}</div>
        ${others.length ? html`<h3>یا پہلے سے بنے کارڈ میں نئی دوا ڈالیں</h3>${choice('kis', others.map((p) => ({ v: p.id, t: p.name, i: 'mareez' })), d.patientId)}` : ''}`,
      on: { async kis({ v }) { Object.assign(d, { patientId: v, name: db.patient(v).name }); await save(); refresh(); } },
      async input(_, v) { d.name = v; d.patientId = null; await save(); for (const b of document.querySelectorAll('.pick.on')) b.classList.remove('on'); },
      ok: () => (d.name.trim() ? null : 'مریض کا نام لکھیں، تاکہ کارڈ کسی اور سے نہ ملے۔'),
    };
  },
  dawai() {
    const m = cur();
    const shot = (k, t, i) => html`<button type="button" class="shot ${m[k] ? 'has' : ''}" data-act="shot" data-k="${k}" data-say="${t}">${m[k] ? html`<img data-blob="${m[k]}" alt="${t}">` : ic(i)}<span>${m[k] ? 'بدلیں' : t}</span></button>`;
    return {
      title: 'دوا', help: 'ڈبے یا پتے کی تصویر کھینچیں، یا دوا کا نام لکھیں۔ پھر بتائیں کہ گولی ہے یا شربت۔',
      body: html`<h2 class="q">دوا کی تصویر کھینچیں</h2>
        <div class="shots" data-p="Visual hierarchy: photo sab se bari">${shot('box', 'ڈبے یا پتے کی تصویر', 'dabba')}${shot('pill', 'گولی کی تصویر', 'goli')}</div>
        ${btn('gallery', 'فون میں سے تصویر چنیں', { icon: 'tasveer', cls: 'quiet wide' })}
        ${field('name', 'یا دوا کا نام لکھیں', m.name, 'type="text" maxlength="60"', 'جیسا ڈبے پر لکھا ہے')}
        <h2>یہ کیا ہے؟</h2><div data-p="Accessibility: tasveer + lafz + tick">${choice('form', Object.entries(FORMS).map(([v, f]) => ({ v, t: f.name, i: v })), m.form, { cls: 'three-up' })}</div>`,
      on: {
        async shot({ k }) { const id = await takePhoto(true); if (id) { await put({ [k]: id }); refresh(); toast('تصویر آ گئی'); } },
        async gallery() { const id = await takePhoto(false); if (id) { await put(m.box ? { pill: id } : { box: id }); refresh(); toast('تصویر آ گئی'); } },
        async form({ v }) { if (m.form && m.form !== v) await put({ doses: {}, prn: null, unit: null, ramzan: null }); await put({ form: v }); refresh(); },
      },
      input: (_, v) => put({ name: v }),
      async ok() {
        const p = problems(m, 'dawai')[0]; if (p) return p[1];
        const key = nameKey(m.name);
        const twin = key && [...(D().patientId ? db.medsOf(D().patientId).filter((x) => isActive(x)) : []), ...D().meds].find((x) => x.id !== m.id && nameKey(x.name) === key);
        if (twin && m.twinOk !== key) {
          if (!(await ask({ i: 'khatra', title: 'یہ دوا پہلے سے لکھی ہے', text: `${twin.name} اس کارڈ میں موجود ہے۔ دو دفعہ لکھنے سے دوا دگنی ہو سکتی ہے۔`, yes: 'پھر بھی لکھیں', no: 'نام بدلوں گا', bad: true }))) return '';
          await put({ twinOk: key });
        }
        return null;
      },
    };
  },
  waqt() {
    const m = cur(); const prn = m.freq === 'prn'; const f = FORMS[m.form];
    if (!f) return ASK.dawai();
    const row = (k, val, head) => html`<div class="count" ${head.vars}><div class="count-h">${ic(head.icon)}<span>${head.name}</span></div>
      <div class="stepper"><button type="button" data-act="jama" data-k="${k}" aria-label="${head.name}: ایک بڑھائیں">${ic('jama')}</button>
      <output><input name="d-${k}" type="text" inputmode="decimal" value="${val || ''}" placeholder="–" aria-label="${head.name}: ${f.name} کی مقدار"><small>${val ? (m.form === 'injection' && !m.unit ? '' : doseWords(m, val)) : 'نہیں لینی'}</small></output>
      <button type="button" data-act="kam" data-k="${k}" aria-label="${head.name}: ایک کم کریں" ${raw(val ? '' : 'disabled')}>${ic('kam')}</button>
      ${m.form === 'goli' ? html`<button type="button" class="half" data-act="aadhi" data-k="${k}" data-say="آدھی گولی">${ic('aadhi')}<span>آدھی گولی ${val % 1 ? 'ہٹائیں' : 'جوڑیں'}</span></button>` : ''}</div></div>`;
    const read = (k) => (k === 'prn' ? m.prn : m.doses[k]) || 0;
    const write = async (k, v) => { const x = Math.min(500, Math.max(0, Math.round(v * 100) / 100)) || null; if (k === 'prn') await put({ prn: x }); else { const doses = { ...m.doses }; if (x) doses[k] = x; else delete doses[k]; await put({ doses }); } };
    return {
      title: 'کب اور کتنی', help: 'پرچی دیکھ کر لکھیں کہ ہر وقت کتنی دوا لینی ہے۔ جس وقت نہیں لینی، اسے خالی چھوڑ دیں۔',
      body: html`<div class="item">${mainPhoto(m, 'sm')}<div><b>${medName(m) || f.name}</b><br><small>پرچی پر جو لکھا ہے وہی لکھیں</small></div></div>
        ${choice('kab', [{ v: 'waqt', t: 'مقررہ وقت پر', i: 'ghari' }, { v: 'prn', t: 'صرف ضرورت پر', i: 'sawal' }], prn ? 'prn' : 'waqt')}
        ${m.form === 'injection' ? html`<h3>مقدار کس میں ہے؟</h3>${choice('unit', Object.entries(INJ_UNITS).map(([v, t]) => ({ v, t })), m.unit, { cls: 'three-up' })}` : ''}
        ${m.form === 'sharbat' ? note('warn', html`شربت <b>ملی لیٹر</b> میں لکھیں، چمچ میں نہیں۔ گھر کے چمچ چھوٹے بڑے ہوتے ہیں۔ دوا کے ساتھ ملا ہوا ناپنے والا کپ یا سرنج استعمال کریں۔`, 'sharbat') : ''}
        <h2>${prn ? 'ایک دفعہ میں کتنی؟' : 'ہر وقت کتنی؟'}</h2>
        <div class="list" data-p="Consistency: har waqt ka rang aur nishan har jagah ek hi">${prn ? row('prn', m.prn, { name: 'ایک دفعہ', icon: 'sawal', vars: raw('style="--c:#DDE5E1;--i:#14231C"') }) : DAY_SLOTS.map((s) => row(s, m.doses[s], { name: SLOTS[s].name, icon: SLOTS[s].icon, vars: slotVars(s) }))}</div>`,
      on: {
        async kab({ v }) { await put({ freq: v === 'prn' ? 'prn' : m.freq === 'prn' ? null : m.freq }); refresh(); },
        async unit({ v }) { await put({ unit: v }); refresh(); },
        async jama({ k }) { await write(k, read(k) + 1); refresh(); speak(doseWords(m, read(k))); },
        async kam({ k }) { await write(k, read(k) - 1); refresh(); },
        async aadhi({ k }) { const v = read(k); await write(k, v % 1 ? Math.floor(v) : v + 0.5); refresh(); },
      },
      input(name, v) { const x = parseFloat(v.replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(',', '.')); write(name.slice(2), Number.isFinite(x) ? x : 0); },
      change: () => refresh(),
      async ok() {
        const p = problems(m, 'waqt')[0]; if (p) return p[1];
        const top = prn ? m.prn : Math.max(...Object.values(m.doses));
        if (f.count && top > 4 && m.bigOk !== top) { if (!(await ask({ i: 'khatra', title: `واقعی ${doseWords(m, top)} ایک ساتھ؟`, text: 'پرچی دوبارہ دیکھ لیں کہ یہی لکھا ہے۔', yes: 'ہاں، پرچی پر یہی ہے', no: 'بدلوں گا' }))) return ''; await put({ bigOk: top }); }
        return null;
      },
    };
  },
  khana() {
    const m = cur();
    return {
      title: 'کھانا', help: 'یہ دوا کھانے سے پہلے لینی ہے یا کھانے کے بعد؟ پرچی دیکھ کر ایک چنیں۔',
      body: html`<h2 class="q">کھانے سے پہلے یا بعد میں؟</h2><div data-p="Simplicity: ek screen, ek sawal">${choice('food', Object.entries(FOODS).map(([v, f]) => ({ v, t: f.name, i: v })), m.food, { cls: 'one foods' })}</div>`,
      on: { async food({ v }) { await put({ food: v }); refresh(); } }, ok: () => problems(m, 'khana')[0]?.[1] ?? null,
    };
  },
  din() {
    const m = cur();
    return {
      title: 'کتنے دن', help: 'یہ دوا روزانہ لینی ہے یا کچھ خاص دن؟ اور کتنے دن تک؟',
      body: html`<h2 class="q">کس دن لینی ہے؟</h2>
        ${choice('freq', [{ v: 'roz', t: 'روزانہ', i: 'calendar' }, { v: 'hafta', t: 'ہفتے کے خاص دن', i: 'calendar' }, { v: 'prn', t: 'صرف ضرورت پر', i: 'sawal' }], m.freq, { cls: 'one' })}
        ${m.freq === 'hafta' ? html`<h3>کون سے دن؟</h3>${choice('wd', WEEKDAYS.map((t, v) => ({ v: String(v), t })), m.weekdays.map(String), { cls: 'three-up', many: true })}` : ''}
        ${m.freq && m.freq !== 'prn' ? html`<h2 class="q">کتنے دن تک؟</h2>${choice('dur', [{ v: 'h', t: 'ہمیشہ', i: 'wapas' }, { v: 'd', t: 'گنے ہوئے دن', i: 'calendar' }], m.forever === null ? null : m.forever ? 'h' : 'd')}
          ${m.forever === false ? field('days', 'کتنے دن؟', m.days ?? '', 'type="number" inputmode="numeric" min="1" max="730"', 'آخری دن کے بعد دوا کارڈ سے خود ہٹ جائے گی') : ''}` : ''}`,
      on: {
        async freq({ v }) { await put({ freq: v, ...(v === 'prn' ? { forever: null, days: null } : {}) }); refresh(); if (v === 'prn' && !m.prn) { toast('اب لکھیں کہ ایک دفعہ میں کتنی لینی ہے'); go('naya/waqt'); } },
        async wd({ v }) { const x = Number(v); await put({ weekdays: m.weekdays.includes(x) ? m.weekdays.filter((d) => d !== x) : [...m.weekdays, x].sort() }); refresh(); },
        async dur({ v }) { await put({ forever: v === 'h', days: null }); refresh(); },
      },
      input: (_, v) => put({ days: Math.min(730, Math.max(0, parseInt(v, 10) || 0)) || null }),
      ok: () => (problems(m, 'waqt')[0] ?? problems(m, 'din')[0])?.[1] ?? null,
    };
  },
  awaaz() {
    const m = cur();
    return {
      title: 'آپ کی آواز', help: 'چاہیں تو اپنی زبان میں بتائیں کہ یہ دوا کب اور کتنی لینی ہے۔ یہ ضروری نہیں، آگے بھی جا سکتے ہیں۔',
      body: html`<h2 class="q">اپنی زبان میں بول دیں</h2><p>پنجابی، پشتو، سندھی، بلوچی، سرائیکی، کوئی بھی زبان۔ مریض "سنیں" دبائے گا تو آپ ہی کی آواز آئے گی۔ یہ مرضی ہے، ضروری نہیں۔</p>${recBox(m.voice)}`,
      on: recActs((id) => put({ voice: id }), () => cur().voice), ok: () => null, skip: !m.voice,
    };
  },
};

/* ---------- recording ka dabba: form, takleef aur team ke clips sab yahi istemal karte hain ---------- */
let live = null;
export const recBox = (id) => html`<div class="rec" data-p="Feedback: laal rang + ginti = recording chal rahi hai"><button type="button" class="rec-b ${live ? 'live' : ''}" data-act="rec" aria-label="${live ? 'ریکارڈنگ روکیں' : 'ریکارڈ کریں'}">${ic(live ? 'ruko' : 'mic')}</button>
  <b class="rec-t" role="status">${live ? 'بول رہے ہیں... روکنے کے لیے دبائیں' : id ? 'ریکارڈ ہو گئی' : 'دبا کر بولیں'}</b>${id && !live ? html`<div class="row wide">${btn('bajao', 'سن کر دیکھیں', { icon: 'sunein' })}${btn('recx', 'مٹائیں', { icon: 'mitao', cls: 'red' })}</div>` : ''}</div>`;
export function recActs(store, current) {
  return {
    async rec() {
      if (live) { const r = live; live = null; clearInterval(r.t); const b = await r.stop(); if (b.size > 800) await store(await db.saveBlob(b)); refresh(); return; }
      voice.stop();
      try { live = await voice.recorder(); } catch { toast('مائیک کی اجازت نہیں ملی۔ براؤزر کی ترتیبات میں مائیک کی اجازت دیں۔', { kind: 'bad', seconds: 7 }); return; }
      const mine = live; const from = Date.now(); await refresh();
      mine.t = setInterval(() => { const s = Math.round((Date.now() - from) / 1000); const el = $('.rec-t'); if (el) el.innerHTML = String(html`${n(s)} سیکنڈ، روکنے کے لیے دبائیں`); else if (live === mine) { live = null; clearInterval(mine.t); mine.stop(); } if (s >= 60 && live === mine) $('.rec-b')?.click(); }, 500);
    },
    bajao: () => talk({ voice: current() }),
    async recx() { const old = current(); await store(null); refresh(); toast('آواز مٹا دی', { undo: async () => { await store(old); refresh(); } }); },
  };
}

/* ---------- qadam 1 ---------- */
screen('naya', (step) => {
  const d = D(); if (!d) { go('home', true); return null; }
  if (step === 'bas') return summary();
  if (step === 'tafseel') return details();
  const key = ASK[step] ? step : 'naam'; const s = ASK[key](); const i = STEPS.indexOf(key);
  return {
    ...s, step: 1, sub: html`سوال ${n(`${i + 1}/${STEPS.length}`)}`,
    foot: btn('aage', d.fix ? 'ٹھیک ہے' : 'آگے', { icon: d.fix ? 'tick' : 'aage', cls: 'main big' }),
    p: ['Visibility: "Qadam 1/3" aur sawal ka number oopar', 'Error prevention: khali khane par rok kar wajah batata hai', 'Simplicity: ek waqt mein ek sawal, sirf zaroori', 'Feedback: chunte hi rang, tick aur awaaz'],
    on: { ...s.on, async aage() { const e = await s.ok(); if (e) return showError(e); if (e === '') return undefined; return go(d.fix || i === STEPS.length - 1 ? 'naya/bas' : `naya/${STEPS[i + 1]}`); } },
  };
});

function doseLines(m) {
  if (m.freq === 'prn') return html`<div class="dose">${n(numText(m.prn))}<span>${doseWords(m, m.prn).split(' ').slice(1).join(' ')}</span>${pills(m, m.prn)}</div>`;
  return html`<div class="list">${DAY_SLOTS.filter((s) => m.doses[s] > 0).map((s) => html`<div class="count" ${slotVars(s)}><div class="count-h">${ic(SLOTS[s].icon)}<span>${SLOTS[s].name}</span></div><div class="dose" style="padding:10px 16px">${n(numText(m.doses[s]))}<span>${doseWords(m, m.doses[s])}</span>${pills(m, m.doses[s])}</div></div>`)}</div>`;
}
export const freqText = (m) => (m.freq === 'prn' ? 'صرف ضرورت پڑنے پر' : html`${m.freq === 'hafta' ? m.weekdays.map((x) => WEEKDAYS[x]).join('، ') : 'روزانہ'}، ${m.forever ? 'ہمیشہ' : html`${n(m.days)} دن`}`);

function summary() {
  const d = D(); const m = cur(); const bad = problems(m)[0]; if (bad) { go(`naya/${bad[0]}`, true); return null; }
  const edit = (to, i, t, v) => html`<button type="button" class="door" data-act="fix" data-to="${to}"><span class="door-ic">${ic(i)}</span><span class="door-t"><b>${t}</b><small>${v}</small></span>${ic('qalam')}</button>`;
  return {
    title: 'یہ دوا لکھ لی', step: 1, help: 'دوا لکھ لی گئی۔ اور دوا لکھنی ہے تو اور دوا دبائیں، ورنہ چیک کریں دبائیں۔',
    body: html`<div class="item">${mainPhoto(m)}<div><b>${medName(m) || FORMS[m.form].name}</b><br><small>${d.name}</small></div></div>
      <div class="list">${edit('dawai', 'dabba', 'دوا', FORMS[m.form].name)}${edit('waqt', 'ghari', 'کب اور کتنی', m.freq === 'prn' ? doseWords(m, m.prn) : DAY_SLOTS.filter((s) => m.doses[s]).map((s) => `${SLOTS[s].name} ${doseWords(m, m.doses[s])}`).join('، '))}${edit('khana', 'pani', 'کھانا', FOODS[m.food].name)}${edit('din', 'calendar', 'کتنے دن', freqText(m))}${edit('awaaz', 'mic', 'آواز', m.voice ? 'ریکارڈ ہے' : 'نہیں ہے')}</div>
      <div data-p="Simplicity: baqi sawal is darwaze ke peeche">${door('#/naya/tafseel', 'jama', 'اور تفصیل', 'پرچی کی تصویر، گنتی، ایکسپائری، ڈاکٹر')}</div>
      ${d.meds.length > 1 ? html`<h3>اس کارڈ کی سب دوائیں</h3><div class="chips">${d.meds.map((x, i) => html`<button type="button" class="pick ${i === d.cur ? 'on' : ''}" data-act="chuno" data-i="${i}">${ic(x.form ?? 'dabba')}<bdi>${x.name || n(i + 1)}</bdi></button>`)}</div>${btn('hatao', 'یہ دوا اس کارڈ سے ہٹائیں', { icon: 'mitao', cls: 'red wide' })}` : ''}`,
    foot: html`${btn('check', 'چیک کریں', { icon: 'tick', cls: 'main big' })}${btn('aur', 'اور دوا', { icon: 'jama' })}`,
    p: ['Visual hierarchy: photo, phir waqt, phir naam', 'Error prevention: har jawab yahin se badla ja sakta hai'],
    on: {
      async fix({ to }) { d.fix = true; await save(); go(`naya/${to}`); },
      async chuno({ i }) { d.cur = Number(i); await save(); render(); },
      async hatao() { const [gone] = d.meds.splice(d.cur, 1); const at = d.cur; d.cur = 0; await save(); render(); toast('دوا ہٹا دی', { undo: async () => { d.meds.splice(at, 0, gone); d.cur = at; await save(); render(); } }); },
      async aur() { d.meds.push(emptyMed()); d.cur = d.meds.length - 1; d.fix = false; await save(); go('naya/dawai'); },
      async check() { d.fix = false; const i = d.meds.findIndex((x) => problems(x).length); if (i >= 0) { d.cur = i; await save(); toast('ایک دوا ابھی ادھوری ہے۔ پہلے اسے پورا کریں۔', { kind: 'bad' }); return go(`naya/${problems(d.meds[i])[0][0]}`); } for (const x of d.meds) x.ok = false; await save(); return go('check/0'); },
    },
  };
}

function details() {
  const m = cur(); const f = FORMS[m.form];
  return {
    title: 'اور تفصیل', step: 1, help: 'یہ سب مرضی سے ہے۔ جتنا معلوم ہو لکھ دیں، باقی چھوڑ دیں۔', p: ['Simplicity: ye sab sawal marzi se, is liye alag'],
    body: html`<p>یہ سب مرضی سے ہے۔ جو معلوم ہو لکھیں۔</p>
      <h3>پرچی کی تصویر</h3>${m.rx ? html`<img class="sheet-img" data-blob="${m.rx}" alt="پرچی کی تصویر">` : ''}${btn('rx', m.rx ? 'پرچی کی تصویر بدلیں' : 'پرچی کی تصویر کھینچیں', { icon: 'camera', cls: 'wide' })}
      ${canScan() ? btn('scan', 'ڈبے کے بارکوڈ سے ایکسپائری بھریں', { icon: 'barcode', cls: 'wide' }) : ''}
      ${field('expiry', 'ایکسپائری (EXP) کی تاریخ', m.expiry, 'type="date"')}${field('batch', 'بیچ نمبر', m.batch, 'type="text" dir="ltr" maxlength="30"')}
      ${f.count ? field('stock', `ابھی گھر میں کتنی ${f.many} ہیں؟`, m.stock ?? '', 'type="number" inputmode="numeric" min="0" max="2000"', 'لے لی دبانے پر گنتی خود کم ہوگی، اور 3 دن کی بچے تو بتائے گی') : ''}
      <h3>دوا کس لیے ہے؟</h3><small>صرف وہی چنیں جو ڈاکٹر نے بتایا ہو</small>${choice('purpose', Object.entries(PURPOSES).map(([v, t]) => ({ v, t })), m.purpose, { cls: 'three-up', many: true })}
      <h3>خاص ہدایت</h3>${choice('tips', Object.entries(TIPS).map(([v, t]) => ({ v, t, i: v })), m.tips, { cls: 'one', many: true })}
      ${field('doctor', 'ڈاکٹر کا نام', m.doctor, 'type="text" maxlength="50"')}${field('rxDate', 'پرچی کی تاریخ', m.rxDate, 'type="date"')}
      ${field('start', 'دوا کب سے شروع ہے؟', m.start ?? '', 'type="date"', 'خالی چھوڑیں تو آج سے')}`,
    foot: btn('hogaya', 'ٹھیک ہے', { icon: 'tick', cls: 'main big' }),
    on: {
      async rx() { const id = await takePhoto(true, 1400); if (id) { await put({ rx: id }); refresh(); } },
      async scan() { const raw_ = await scan(); if (!raw_) return; const g = parseGS1(raw_); if (!g.gtin && !g.expiry && !g.batch) return void toast('اس بارکوڈ میں ایکسپائری نہیں ملی۔ ڈبہ دیکھ کر خود لکھیں۔', { kind: 'bad' }); if (await ask({ i: 'barcode', title: 'ڈبے سے ملا کر دیکھیں', body: html`<table class="table"><tr><th>ایکسپائری</th><td>${n(g.expiry ?? '—')}</td></tr><tr><th>بیچ نمبر</th><td>${n(g.batch ?? '—')}</td></tr></table>`, yes: 'ٹھیک ہے، یہی لکھا ہے', no: 'غلط ہے' })) { await put({ ...(g.expiry ? { expiry: g.expiry } : {}), ...(g.batch ? { batch: g.batch } : {}), ...(g.gtin ? { gtin: g.gtin } : {}) }); refresh(); } },
      async purpose({ v }) { await put({ purpose: flip(m.purpose, v) }); refresh(); }, async tips({ v }) { await put({ tips: flip(m.tips, v) }); refresh(); },
      hogaya: () => go('naya/bas'),
    },
    input: (k, v) => put({ [k]: k === 'stock' ? (v === '' ? null : Math.max(0, parseInt(v, 10) || 0)) : k === 'start' ? v || null : v }),
  };
}
const flip = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/* ---------- qadam 2: tasdeeq ---------- */
screen('check', (idx) => {
  const d = D(); const i = Number(idx) || 0; const m = d?.meds[i]; if (!m || !d.name) { go('home', true); return null; }
  const bad = problems(m)[0]; if (bad) { d.cur = i; save(); go(`naya/${bad[0]}`, true); return null; }
  const rx = m.rx ?? d.meds.find((x) => x.rx)?.rx;
  return {
    title: 'پرچی سے ملائیں', step: 2, sub: html`دوا ${n(`${i + 1}/${d.meds.length}`)}`, help: 'پرچی دیکھیں۔ یہ دوا، وقت اور گنتی ٹھیک ہے؟ ٹھیک ہے دبائیں، ورنہ بدلیں دبائیں۔',
    p: ['Error prevention: har dawai ki tasdeeq ke baghair card nahi banta', 'Visual hierarchy: photo > waqt > ginti > naam', 'Feedback: tasdeeq par agli dawai aati hai'],
    body: html`<div style="display:grid;grid-template-columns:${rx ? '1fr 1fr' : '1fr'};gap:14px;justify-items:center" data-p="Visual hierarchy: sab se bari photo">${m.box || m.pill ? html`<img class="ph" style="width:100%;height:${rx ? 200 : 260}px" data-blob="${m.box ?? m.pill}" alt="دوا کی تصویر">` : photo(null, m)}${rx ? html`<button type="button" class="shot has" style="min-height:0;width:100%" data-act="bari" aria-label="پرچی بڑی کر کے دیکھیں"><img data-blob="${rx}" alt="پرچی کی تصویر"><span>پرچی</span></button>` : ''}</div>
      ${medName(m) ? html`<h2 style="text-align:center">${medName(m)}</h2>` : ''}
      ${doseLines(m)}
      <div class="item">${food(m.food)}<div><b>${FOODS[m.food].name}</b><br>${freqText(m)}${m.days ? html`<br><small>آخری دن: ${day(lastDay({ ...m, start: m.start ?? medDay() }))}</small>` : ''}</div></div>
      ${rx ? '' : note('warn', 'پرچی کی تصویر نہیں ہے۔ اصل پرچی ہاتھ میں لے کر ملائیں۔', 'kaghaz')}`,
    foot: html`${btn('haan', 'ٹھیک ہے', { icon: 'tick', cls: 'main big' })}${btn('badlo', 'بدلیں', { icon: 'qalam' })}`,
    on: {
      bari: async () => { const u = await db.url(rx); await ask({ title: 'پرچی', body: html`<img class="sheet-img" src="${u}" alt="پرچی">`, no: 'بند کریں' }); },
      async badlo() { d.cur = i; await save(); go('naya/bas'); },
      async haan() { m.ok = true; await save(); const next = d.meds.findIndex((x) => !x.ok); if (next >= 0) return go(`check/${next}`); const pid = await commit(); voice.tickSound(); toast('کارڈ بن گیا'); return go(`card/${pid}`, true); },
    },
  };
});

const shape = (m) => JSON.stringify([m.form, m.unit, m.doses, m.prn, m.food, m.freq, m.weekdays, m.days, m.forever]);
async function commit() {
  const d = D(); if (d.meds.some((m) => !m.ok || problems(m).length)) throw new Error('tasdeeq baqi');
  const today = medDay(); let p = d.patientId && db.patient(d.patientId);
  if (!p) p = await db.savePatient(db.newPatient(d.name.trim()));
  const had = db.medsOf(p.id).length > 0;
  const now = Date.now();
  for (const [i, { ok, twinOk, bigOk, ...m }] of d.meds.entries()) {
    const old = db.med(m.id);
    if (old) {
      const moved = shape(old) !== shape(m); const over = old.days && today > lastDay(old);
      await db.saveMed({ ...old, ...m, status: 'jari', start: over && moved ? m.start && m.start !== old.start ? m.start : today : m.start ?? old.start, ...(moved ? { tag: { kind: 'badli', until: addDays(today, 7) }, ramzan: null } : {}) });
    } else await db.saveMed({ ...m, patientId: p.id, status: 'jari', start: m.start ?? today, addedAt: now + i, /* tarteeb hamesha wohi jo likhi */ tag: had ? { kind: 'nayi', until: addDays(today, 7) } : null });
  }
  if (p.ramzan && db.medsOf(p.id).some((m) => isActive(m) && m.freq !== 'prn' && !m.ramzan)) { await db.savePatient({ ...p, ramzan: false }); setTimeout(() => toast('رمضان موڈ بند ہو گیا، کیونکہ نئی یا بدلی دوا کا سحری اور افطار کا وقت ابھی نہیں لکھا۔', { kind: 'bad', seconds: 9 }), 1500); }
  await db.set('draft', null);
  return p.id;
}

/* card mein se ek dawai badlo */
screen('badlo', (pid) => {
  const p = db.patient(pid); if (!p) { go('mere', true); return null; }
  const list = db.medsOf(pid).filter((m) => m.status !== 'band');
  return {
    title: 'کون سی دوا بدلنی ہے؟', help: 'جس دوا کو بدلنا ہے اس پر دبائیں۔',
    body: list.length ? html`<ul class="list">${list.map((m) => html`<li><button type="button" class="door" data-act="chuno" data-id="${m.id}">${mainPhoto(m, 'sm')}<span class="door-t"><b>${medName(m) || FORMS[m.form].name}</b><small>${freqText(m)}</small></span>${ic('qalam')}</button></li>`)}</ul>` : empty('dabba', 'کوئی دوا نہیں', 'پہلے کارڈ میں دوا لکھیں۔'),
    foot: btn('nayi', 'نئی دوا لکھیں', { icon: 'jama', cls: 'main big' }),
    on: { chuno: ({ id }) => startDraft({ patientId: pid, meds: [structuredClone(db.med(id))], to: 'naya/bas' }), nayi: () => newCard(pid) },
  };
});
