// Ghar ki sehat: Karachi aur Pakistan ke aam masail. Maloomat WHO, EPI Pakistan aur SIEHS se, zariye "zariye" screen par.
import * as db from '../db.js';
import * as cloud from '../cloud.js';
import * as draw from '../draw.js';
import { ANC_WEEKS, EPI, addDays, clock, dateStr, daysBetween, googleLink } from '../core.js';
import { go, refresh, screen, showError } from '../app-core.js';
import { $, btn, choice, day, door, empty, field, fullDay, html, ic, link, maps, n, note, share, toast, wa } from '../ui.js';
import { dropWithUndo } from './tools.js';

const today = () => dateStr(new Date());
const bullets = (list, red) => html`<ul class="bul ${red ? 'red' : ''}">${list.map(([i, t]) => html`<li>${ic(i)}<span>${t}</span></li>`)}</ul>`;
const call1122 = () => link('tel:1122', html`ایمبولینس ${n(1122)}`, { icon: 'phone', cls: 'main red big wide', ext: false });
const call1123 = () => link('tel:1123', html`مفت ڈاکٹر، ٹیلی طبیب ${n(1123)}`, { icon: 'doctor', cls: 'wide', ext: false });

/* bachon ke teeke */
screen('teeke', () => {
  const kids = db.items('bacha');
  return { title: 'بچوں کے ٹیکے', help: 'بچے کا نام اور پیدائش کی تاریخ لکھیں۔ ایپ بتائے گی کہ اگلا ٹیکہ کب لگنا ہے۔ یہ ٹیکے سرکاری مرکز پر مفت ہیں۔', p: ['Visibility: agla teeka sab se bara', 'Error prevention: tareekh khud nikalti hai, hisaab nahi karna'],
    body: html`<p>15 مہینے کی عمر تک 6 دفعہ جانا ہے۔ سرکاری مرکز پر یہ سب ٹیکے <b>مفت</b> ہیں۔</p>
      ${kids.map((k) => { const next = EPI.find((e) => !k.done?.[e.key]); const at = next?.at(k.dob); const late = at && at < today(); return html`<section class="group"><h2>${ic('bacha')} ${k.name}</h2>
        ${next ? html`${note(late ? 'warn' : 'ok', html`<b>اگلا: ${next.when}</b><br>${fullDay(at)}${late ? html`<br>تاریخ گزر گئی ہے۔ مرکز پر جائیں، وہ بتائیں گے کہ اب کون سا ٹیکہ لگے گا۔` : ''}`, 'calendar')}${late ? '' : link(googleLink({ day: at, t: '09:00', title: 'Bachay ka teeka' }), 'کیلنڈر میں ڈالیں', { icon: 'calendar', cls: 'wide' })}` : note('ok', 'سب ٹیکے لگ گئے، ماشاءاللہ۔', 'tick')}
        <ul class="list">${EPI.map((e) => html`<li class="item"><div><b>${e.when}</b> <small>${day(e.at(k.dob))} ${n(e.at(k.dob).slice(0, 4))}</small><br><small><bdi>${e.vaccines.join(', ')}</bdi></small></div>${btn('lag', k.done?.[e.key] ? 'لگ گیا' : 'لگ گیا؟', { icon: k.done?.[e.key] ? 'tick' : 'jama', cls: `mini ${k.done?.[e.key] ? 'main' : ''}`, data: { id: k.id, k: e.key } })}</li>`)}</ul>${btn('mitao', 'یہ بچہ ہٹائیں', { icon: 'mitao', cls: 'red', data: { id: k.id } })}</section>`; })}
      <section class="group"><h2>${ic('jama')} بچہ لکھیں</h2>${field('kn', 'بچے کا نام', '', 'type="text" maxlength="30"')}${field('kd', 'پیدائش کی تاریخ', '', `type="date" max="${today()}"`)}${btn('likho', 'تاریخیں نکالیں', { icon: 'calendar', cls: 'main wide' })}</section>
      ${note('ok', html`سندھ میں 9 سال کی بچیوں کو سروائیکل کینسر سے بچاؤ کا ٹیکہ <bdi>(HPV)</bdi> بھی مفت لگتا ہے۔`)}${link('tel:1166', html`ٹیکوں کی ہیلپ لائن ${n(1166)}`, { icon: 'phone', cls: 'wide', ext: false })}${link(maps('EPI vaccination centre near me'), 'قریبی ٹیکہ مرکز', { icon: 'naqsha', cls: 'wide' })}`,
    on: {
      async likho() { const name = $('[name=kn]').value.trim(); const dob = $('[name=kd]').value; if (!name) return showError('بچے کا نام لکھیں۔'); if (!dob || dob > today()) return showError('پیدائش کی صحیح تاریخ لکھیں۔'); await db.saveItem('bacha', { name, dob, done: {} }); refresh(); return toast('تاریخیں نکل آئیں'); },
      async lag({ id, k }) { const r = db.data.items.find((i) => i.id === id); await db.saveItem('bacha', { ...r, done: { ...r.done, [k]: !r.done?.[k] } }); refresh(); }, mitao: ({ id }) => dropWithUndo(id),
    } };
});

screen('dengue', () => ({
  title: 'ڈینگی اور بخار', help: 'اگر پیٹ میں سخت درد ہو، بار بار الٹی آئے، یا خون آئے تو فوراً ہسپتال جائیں۔', p: ['Visual hierarchy: khatre ki nishaniyan sab se oopar aur laal', 'Simplicity: pehle kab hospital, phir baqi'],
  body: html`<h2>ان میں سے ایک بھی ہو تو فوراً ہسپتال</h2>${bullets([['khatra', 'پیٹ میں سخت درد'], ['khatra', 'بار بار الٹی، یا الٹی یا پاخانے میں خون'], ['khatra', 'مسوڑھوں یا ناک سے خون'], ['khatra', 'سانس تیز چلنا'], ['khatra', 'بہت کمزوری، بے چینی، یا جلد ٹھنڈی اور پیلی']], true)}
    ${note('bad', 'یہ نشانیاں اکثر بخار اترنے کے بعد آتی ہیں۔ بخار اتر جائے تب بھی 2 دن دھیان رکھیں۔')}${call1122()}
    <h2>گھر پر</h2>${bullets([['neend', 'آرام کریں'], ['pani', 'پانی اور دوسری پینے کی چیزیں زیادہ لیں'], ['nahi', html`<bdi>Ibuprofen</bdi> اور <bdi>Aspirin</bdi> خود سے نہ لیں، ان سے خون بہنے کا خطرہ بڑھتا ہے`], ['doctor', 'بخار کی کون سی دوا لینی ہے، ڈاکٹر سے پوچھیں']])}${call1123()}
    <h2>مچھر سے بچاؤ</h2>${bullets([['machhar', 'ڈینگی کا مچھر دن میں کاٹتا ہے، پوری آستین پہنیں'], ['pani', 'ہر ہفتے پانی کی ٹینکی، بالٹی، گملے اور کولر خالی کر کے صاف کریں'], ['ghar', 'پانی کے برتن ڈھانپ کر رکھیں']])}
    ${lastLink('بخار کا نمبر لکھیں', 'garmi')}`,
}));
const lastLink = (t, i) => { const id = db.get('last') ?? db.data.patients[0]?.id; return id ? door(`#/naap/${id}/bukhar`, i, t, 'ڈاکٹر کو دکھانے کے لیے') : ''; };

screen('dast', () => {
  const at = db.get('ors'); const left = at ? at + 24 * 3600000 - Date.now() : 0;
  return { title: 'دست اور او آر ایس', help: 'ایک پیکٹ ایک لیٹر صاف پانی میں گھولیں۔ 24 گھنٹے بعد بچا ہوا پھینک دیں۔', p: ['Feedback: ORS kab tak theek hai, ginti samne', 'Simplicity: 3 qadam tasveer ke saath'],
    body: html`<ol class="three"><li><div class="pic">${ic('pani')}</div>${n(1)} ایک لیٹر صاف پانی لیں</li><li><div class="pic">${ic('kaghaz')}</div>${n(2)} پورا پیکٹ گھولیں</li><li><div class="pic">${ic('ghari')}</div>${n(3)} 24 گھنٹے میں پی لیں</li></ol>
      ${note('warn', 'پیکٹ پر لکھی پانی کی مقدار ضرور دیکھیں۔ کچھ پیکٹ چھوٹے ہوتے ہیں۔ چینی یا نمک اوپر سے نہ ڈالیں۔', 'kaghaz')}
      ${left > 0 ? html`<div class="note ok" style="display:block;text-align:center">یہ او آر ایس اتنی دیر اور ٹھیک ہے<div class="big-n">${Math.floor(left / 3600000)}:${String(Math.floor(left / 60000) % 60).padStart(2, '0')}</div><small>${n(clock(at))} پر بنایا تھا</small></div>` : at ? note('bad', '24 گھنٹے ہو گئے۔ یہ پھینک دیں اور نیا بنائیں۔') : ''}${btn('bana', left > 0 ? 'ابھی نیا بنایا' : 'ابھی او آر ایس بنایا', { icon: 'ghari', cls: 'main wide' })}
      <h2>فوراً ڈاکٹر کے پاس جائیں اگر</h2>${bullets([['khatra', 'پاخانے میں خون آئے'], ['khatra', 'بچہ پی نہ سکے، یا بہت سست اور بے ہوش سا ہو'], ['khatra', 'آنکھیں دھنسی ہوں، منہ خشک ہو، پیشاب بہت کم آئے'], ['khatra', 'دست کئی دن سے بند نہ ہوں']], true)}
      <p>دودھ پیتے بچے کا دودھ بند نہ کریں، اور کھانا دیتے رہیں۔</p>${call1123()}${call1122()}`,
    on: { async bana() { await db.set('ors', Date.now()); refresh(); toast('وقت لکھ لیا۔ 24 گھنٹے بعد پھینک دیں۔'); } }, after: () => { if (left <= 0) return null; const t = setInterval(refresh, 60000); return () => clearInterval(t); } };
});

const CITY = { karachi: 'کراچی', hyderabad: 'حیدرآباد', sukkur: 'سکھر', larkana: 'لاڑکانہ', lahore: 'لاہور', islamabad: 'اسلام آباد', faisalabad: 'فیصل آباد', multan: 'ملتان', peshawar: 'پشاور', quetta: 'کوئٹہ' };
screen('garmi', () => {
  const city = db.get('city', 'karachi');
  return { title: 'گرمی اور ہوا', help: 'آج کی گرمی اور ہوا کا حال۔ بہت گرمی ہو تو سائے میں رہیں اور پانی پیتے رہیں۔', p: ['Feedback: net na ho to saaf batata hai', 'Visibility: maloomat kab ki hai, likha hai'],
    body: html`<label class="field"><span>شہر</span><select name="city">${Object.entries(CITY).map(([v, t]) => html`<option value="${v}" ${v === city ? html`selected` : ''}>${t}</option>`)}</select></label><div id="mausam">${note('ok', 'حال معلوم کر رہے ہیں۔ پہلی دفعہ ایک منٹ لگ سکتا ہے۔', 'ghari')}</div>
      <h2>بہت گرمی میں</h2>${bullets([['ghar', 'دوپہر میں باہر کا سخت کام نہ کریں، سائے یا ٹھنڈی جگہ رہیں'], ['pani', 'پیاس نہ ہو تب بھی پانی پیتے رہیں'], ['garmi', 'ہلکے ڈھیلے کپڑے پہنیں، جلد گیلی رکھیں'], ['log', 'اکیلے رہنے والے بزرگوں اور بیماروں کا حال پوچھیں'], ['bachay', 'بچے کو بند گاڑی میں کبھی نہ چھوڑیں']])}
      ${note('warn', 'دل یا گردے کے مریض ڈاکٹر سے پوچھیں کہ کتنا پانی پینا ہے۔ کچھ دواؤں کو گرمی سے بچا کر رکھنا ہوتا ہے، ڈبے پر دیکھیں۔', 'dil')}<h2>فوراً 1122 کو کال کریں</h2>${bullets([['khatra', 'بے ہوشی، الجھی باتیں یا جھٹکے'], ['khatra', 'جسم بہت گرم ہو']], true)}<p>مدد آنے تک ٹھنڈی جگہ لے جائیں اور جسم پر پانی ڈالیں۔</p>${call1122()}`,
    async change(_, v) { await db.set('city', v); refresh(); },
    after(view) {
      const el = $('#mausam', view);
      cloud.weather(city).then((w) => { if (!el.isConnected) return; const hot = w.feelsMaxToday >= 40; el.innerHTML = String(html`${hot ? note('bad', html`<b>آج بہت گرمی ہے۔</b> دوپہر میں باہر نہ نکلیں۔`, 'garmi') : ''}<div class="stat"><div>ابھی<br><span class="big-n">${Math.round(w.temp)}°</span></div><div>آج زیادہ سے زیادہ محسوس<br><span class="big-n">${Math.round(w.feelsMaxToday)}°</span></div><div>کل محسوس<br><span class="big-n">${Math.round(w.feelsMaxTomorrow)}°</span></div><div>ہوا کا نمبر <bdi>(AQI)</bdi><br><span class="big-n">${w.aqi ?? '—'}</span></div></div>${w.aqi > 150 ? note('warn', 'ہوا گندی ہے۔ دمے اور سانس کے مریض، بچے اور بزرگ گھر کے اندر رہیں۔', 'saans') : ''}<small>${n(clock(w.at))} کا حال، <bdi>Open-Meteo.com</bdi></small>`); })
        .catch((e) => { if (el.isConnected) el.innerHTML = String(note('warn', `موسم کا حال نہیں ملا۔ ${cloud.cloudText(e)}`, 'garmi')); });
    } };
});

screen('khoon', () => {
  const b = db.get('blood', {});
  return { title: 'خون چاہیے', help: 'بلڈ گروپ اور ہسپتال لکھیں۔ ایک تصویر بنے گی جو واٹس ایپ پر بھیج سکتے ہیں۔', p: ['Visual hierarchy: tasveer par blood group sab se bara', 'Error prevention: adhoori maloomat par rokta hai'],
    body: html`<h2>کون سا خون چاہیے؟</h2>${choice('g', ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((v) => ({ v, t: html`<bdi>${v}</bdi>` })), b.group, { cls: 'three-up' })}${field('place', 'ہسپتال اور شہر', b.place, 'type="text" maxlength="60"')}${field('units', 'کتنی بوتلیں؟', b.units, 'type="number" inputmode="numeric" min="1" max="20"')}${field('when', 'کب تک چاہیے؟', b.when, 'type="text" maxlength="30"', 'جیسے: آج رات 8 بجے')}${field('phone', 'رابطے کا نمبر', b.phone, 'type="tel" maxlength="15"', 'یہ نمبر ہر اس شخص کو نظر آئے گا جسے تصویر ملے')}
      <h2>خون کون دے سکتا ہے؟</h2>${bullets([['tick', 'عمر 18 سے 65 سال'], ['tick', 'وزن کم سے کم 50 کلو'], ['tick', 'آج طبیعت ٹھیک ہو، نزلہ یا بخار نہ ہو'], ['nahi', '6 مہینے کے اندر ٹیٹو نہ بنوایا ہو'], ['nahi', 'حاملہ یا دودھ پلانے والی ماں نہ ہو']])}<p>آخری فیصلہ بلڈ بینک کا ڈاکٹر کرتا ہے۔ خون ہمیشہ ٹیسٹ شدہ لیں۔</p>${link(maps('blood bank near me'), 'قریبی بلڈ بینک', { icon: 'naqsha', cls: 'wide' })}`,
    foot: btn('banao', 'تصویر بنا کر بھیجیں', { icon: 'whatsapp', cls: 'main big' }),
    input: (k, v) => db.set('blood', { ...db.get('blood', {}), [k]: v }),
    on: { async g({ v }) { await db.set('blood', { ...db.get('blood', {}), group: v }); refresh(); }, async banao() { const x = db.get('blood', {}); if (!x.group) return showError('بلڈ گروپ چنیں۔'); if (!x.place?.trim() || !x.phone?.trim()) return showError('ہسپتال اور رابطے کا نمبر لکھیں، تاکہ لوگ پہنچ سکیں۔'); return share(await draw.toBlob(await draw.bloodCard(x), 'image/jpeg'), 'khoon-chahiye.jpg', `${x.group} خون کی ضرورت ہے۔ ${x.place}۔ رابطہ: ${x.phone}`); } } };
});

screen('hamal', () => {
  const h = db.get('hamal'); const weeks = h ? Math.floor(daysBetween(h, today()) / 7) : 0; const next = h && ANC_WEEKS.find((w) => addDays(h, w * 7) >= today());
  return { title: 'حمل کے معائنے', help: 'آخری ماہواری کی تاریخ لکھیں۔ ایپ بتائے گی کہ ڈاکٹر کے پاس کب کب جانا ہے۔', p: ['Visual hierarchy: khatre ki nishaniyan laal', 'Error prevention: agla moaina khud nikalta hai'],
    body: html`<p>حمل میں کم سے کم 8 دفعہ معائنہ کرائیں، چاہے طبیعت ٹھیک ہو۔</p>${field('lmp', 'آخری ماہواری کا پہلا دن', h ?? '', `type="date" max="${today()}" min="${addDays(today(), -300)}"`)}
      ${h ? html`<div class="stat"><div>اب تقریباً<br><span class="big-n">${weeks}</span> ہفتے</div><div>اگلا معائنہ<br>${next ? html`<b>${day(addDays(h, next * 7))}</b><br>${n(next)} ہفتے پر` : 'ڈاکٹر سے پوچھیں'}</div></div><table class="table"><tr><th>معائنہ</th><th>ہفتہ</th><th>تاریخ تک</th></tr>${ANC_WEEKS.map((w, i) => html`<tr><td>${n(i + 1)}</td><td>${n(w)}</td><td>${day(addDays(h, w * 7))} ${addDays(h, w * 7) < today() ? ic('tick') : ''}</td></tr>`)}</table>${next ? link(googleLink({ day: addDays(h, next * 7), t: '09:00', title: 'Doctor ki tareekh' }), 'اگلا معائنہ کیلنڈر میں', { icon: 'calendar', cls: 'wide' }) : ''}${btn('hatao', 'یہ تاریخ مٹائیں', { icon: 'mitao', cls: 'red' })}` : ''}
      <h2>فوراً ہسپتال جائیں اگر</h2>${bullets([['khatra', 'خون آئے'], ['khatra', 'سر میں سخت درد ہو یا نظر دھندلی ہو'], ['khatra', 'جھٹکے یا بے ہوشی'], ['khatra', 'تیز بخار یا پیٹ میں سخت درد'], ['khatra', 'بچے کی حرکت کم یا بند ہو جائے'], ['khatra', 'وقت سے پہلے پانی آ جائے']], true)}${call1122()}${note('warn', 'حمل میں کوئی بھی دوا خود سے نہ لیں، دیسی بھی نہیں۔ پہلے ڈاکٹر سے پوچھیں۔', 'capsule')}<small>تاریخیں اندازہ ہیں۔ الٹراساؤنڈ کے بعد ڈاکٹر بدل سکتا ہے۔</small>`,
    async change(_, v) { await db.set('hamal', v || null); refresh(); }, on: { async hatao() { const old = h; await db.set('hamal', null); refresh(); toast('مٹا دی', { undo: async () => { await db.set('hamal', old); refresh(); } }); } } };
});

screen('kutta', () => ({
  title: 'کتا کاٹ لے تو', help: 'زخم کو فوراً صابن اور بہتے پانی سے 15 منٹ دھوئیں، پھر اسی وقت ہسپتال جا کر ٹیکہ لگوائیں۔', p: ['Feedback: 15 minute ki ghari samne chalti hai', 'Simplicity: do kaam, isi tarteeb mein'],
  body: html`${note('bad', html`<b>انتظار نہ کریں۔</b> ریبیز کی نشانیاں آ جائیں تو علاج نہیں رہتا۔ وقت پر ٹیکہ جان بچا لیتا ہے۔`)}<h2>${n(1)} ابھی زخم دھوئیں</h2><p>صابن اور بہتے پانی سے پورے <b>15 منٹ</b>۔ چھوٹی خراش ہو تب بھی۔</p><div class="big-n" id="ghari" style="text-align:center;font-size:4rem" role="timer">15:00</div>${btn('shuru', '15 منٹ کی گھڑی چلائیں', { icon: 'ghari', cls: 'main wide' })}
    <h2>${n(2)} فوراً ہسپتال جائیں</h2><p>ریبیز کے ٹیکے کا پوچھیں۔ زخم گہرا ہو یا خون نکلا ہو تو ڈاکٹر سے امیونوگلوبلین کا بھی پوچھیں۔ ٹیکوں کا پورا کورس لگوائیں۔</p>${link(maps('anti rabies vaccine hospital near me'), 'قریبی ہسپتال', { icon: 'naqsha', cls: 'wide' })}${call1122()}
    <h2>یہ نہ کریں</h2>${bullets([['nahi', 'مرچ، تیل، چونا یا مٹی نہ لگائیں'], ['nahi', 'یہ نہ سوچیں کہ پالتو کتا تھا'], ['nahi', 'بلی یا بندر نے کاٹا ہو تب بھی یہی کریں']], true)}`,
  on: { shuru(_, el) { el.disabled = true; const end = Date.now() + 15 * 60000; const t = setInterval(() => { const g = $('#ghari'); if (!g) return clearInterval(t); const s = Math.max(0, Math.round((end - Date.now()) / 1000)); g.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (!s) { clearInterval(t); navigator.vibrate?.(800); toast('15 منٹ ہو گئے۔ اب فوراً ہسپتال جائیں۔', { seconds: 15 }); } return undefined; }, 500); } },
}));

const PLACES = [['ghar', 'سرکاری ہسپتال', 'government hospital near me'], ['madad', 'ایمرجنسی', 'emergency hospital near me'], ['patta', 'فارمیسی', 'pharmacy near me'], ['khoon', 'بلڈ بینک', 'blood bank near me'], ['bacha', 'ٹیکہ مرکز', 'EPI vaccination centre near me'], ['qatre', 'ڈائیلاسز', 'dialysis centre near me'], ['dil', 'دل کا ہسپتال', 'cardiac hospital near me'], ['saans', 'ٹی بی مرکز', 'TB centre near me'], ['hamal', 'زچہ بچہ', 'maternity hospital near me'], ['kaghaz', 'لیبارٹری', 'medical laboratory near me']];
screen('qareeb', () => ({ title: 'قریبی مرکز', help: 'جو جگہ چاہیے اس پر دبائیں۔ نقشہ کھل جائے گا۔', p: ['Simplicity: likhna nahi, sirf dabana'], body: html`<p>دبائیں تو گوگل میپس آپ کے قریب کی جگہیں دکھائے گا۔ جانے سے پہلے فون کر کے پوچھ لیں کہ کھلا ہے۔</p><div class="tiles">${PLACES.map(([i, t, q]) => html`<a class="door" href="${maps(q)}" target="_blank" rel="noopener"><span class="door-ic">${ic(i === 'saans' ? 'inhaler' : i)}</span><span class="door-t"><b>${t}</b></span></a>`)}</div>` }));

screen('kharcha', () => {
  const list = db.items('kharcha'); const m = today().slice(0, 7); const sum = (k) => list.filter((r) => r.day.startsWith(k)).reduce((a, r) => a + r.rs, 0); const money = (x) => n(`Rs ${x.toLocaleString('en-PK')}`);
  return { title: 'دوا کا خرچہ', help: 'دوا خرید کر رقم لکھیں۔ مہینے کا کل خرچہ خود نکل آئے گا۔', p: ['Feedback: likhte hi mahine ka total badalta hai'],
    body: html`<div class="stat"><div>اس مہینے<br><b style="font-size:1.4rem">${money(sum(m))}</b></div><div>اس سال<br><b style="font-size:1.4rem">${money(sum(m.slice(0, 4)))}</b></div></div>${field('rs', 'کتنے روپے؟', '', 'type="number" inputmode="numeric" min="1" max="9999999"')}${field('kya', 'کس چیز کے؟', '', 'type="text" maxlength="40"', 'جیسے: بی پی کی دوا، ٹیسٹ')}${btn('likho', 'لکھ دیں', { icon: 'tick', cls: 'main wide' })}
      ${note('ok', html`<b>خرچہ کم کرنے کے لیے</b> ڈاکٹر یا فارماسسٹ سے پوچھیں: "اسی فارمولے کی سستی دوا ہے؟" سرکاری قیمت <bdi>Mehfooz Dawa</bdi> ایپ میں نظر آتی ہے۔ خود سے دوا نہ بدلیں۔`, 'paisa')}
      ${list.length ? html`<ul class="list">${list.slice(0, 50).map((r) => html`<li class="item"><div><b>${money(r.rs)}</b> ${r.kya}<br><small>${day(r.day)}</small></div>${btn('mitao', 'مٹائیں', { icon: 'mitao', cls: 'mini red', data: { id: r.id } })}</li>`)}</ul>` : ''}`,
    on: { async likho() { const rs = Math.round(parseFloat($('[name=rs]').value)); if (!(rs > 0)) return showError('رقم لکھیں، جیسے 850۔'); await db.saveItem('kharcha', { rs, kya: $('[name=kya]').value.trim(), day: today() }); refresh(); return toast('خرچہ لکھ دیا'); }, mitao: ({ id }) => dropWithUndo(id) } };
});

const NUMBERS = [['1122', 'ریسکیو، مفت ایمبولینس', 'سندھ، پنجاب، خیبر پختونخوا، بلوچستان۔ 24 گھنٹے', 'phone'], ['1123', 'ٹیلی طبیب، مفت ڈاکٹر کا مشورہ', 'ذہنی پریشانی کے لیے بھی۔ 24 گھنٹے', 'doctor'], ['115', 'ایدھی ایمبولینس', '', 'phone'], ['1020', 'چھیپا ایمبولینس', '', 'phone'], ['1166', 'ٹیکے اور پولیو کی ہیلپ لائن', '', 'bacha'], ['16', 'فائر بریگیڈ', '', 'khatra'], ['15', 'پولیس', '', 'dhaal']];
screen('number', () => ({ title: 'ضروری نمبر', help: 'جس نمبر پر کال کرنی ہے اس پر دبائیں۔', p: ['Visual hierarchy: number sab se bara', 'Affordance: poori patti dabti hai'], body: html`<div class="list">${NUMBERS.map(([num, t, s, i]) => html`<a class="door" href="tel:${num}"><span class="door-ic">${ic(i)}</span><span class="door-t"><b>${t}</b>${s ? html`<small>${s}</small>` : ''}</span><span class="big-n" style="font-size:1.7rem">${num}</span></a>`)}</div>${note('ok', 'دل بہت اداس ہو یا جینے کا دل نہ کرے تو اکیلے نہ رہیں۔ گھر میں کسی کو بتائیں اور 1123 پر بات کریں۔ خطرہ ہو تو 1122۔', 'dil')}` }));

screen('zariye', () => ({
  title: 'معلومات کہاں سے ہیں', help: 'اس ایپ کی صحت کی معلومات عالمی ادارہ صحت اور پاکستان کے سرکاری اداروں سے ہیں۔', p: ['Visibility: har maloomat ka zariya khula'],
  body: html`<p>"گھر کی صحت" کی باتیں ان اداروں کے صفحوں سے آسان اردو میں لکھی گئی ہیں۔ یہ ڈاکٹر کا بدل نہیں ہیں۔</p><div class="list">${[['ڈینگی', 'WHO', 'https://www.who.int/news-room/fact-sheets/detail/dengue-and-severe-dengue'], ['بچوں کے ٹیکے', 'EPI Pakistan', 'https://www.epi.gov.pk/immunization-schedule/'], ['دست', 'WHO', 'https://www.who.int/news-room/fact-sheets/detail/diarrhoeal-disease'], ['او آر ایس', 'MSF', 'https://medicalguidelines.msf.org/en/viewport/EssDr/english/oral-rehydration-salts-ors-16684387.html'], ['گرمی', 'WHO', 'https://www.who.int/news-room/fact-sheets/detail/climate-change-heat-and-health'], ['کتے کا کاٹنا', 'WHO', 'https://www.who.int/news-room/fact-sheets/detail/rabies'], ['حمل کے معائنے', 'WHO', 'https://www.who.int/news/item/07-11-2016-new-guidelines-on-antenatal-care-for-a-positive-pregnancy-experience'], ['خون دینا', 'WHO', 'https://www.who.int/campaigns/world-blood-donor-day/2018/who-can-give-blood'], ['اینٹی بائیوٹک', 'WHO', 'https://www.who.int/news-room/fact-sheets/detail/antimicrobial-resistance'], ['1122 اور 1123', 'SIEHS', 'https://www.siehs.org/'], ['موسم اور ہوا', 'Open-Meteo', 'https://open-meteo.com/']].map(([t, w, u]) => html`<a class="door" href="${u}" target="_blank" rel="noopener"><span class="door-t"><b>${t}</b><small><bdi>${w}</bdi></small></span>${ic('aage')}</a>`)}</div>`,
}));
export { cloud, empty, go, wa };
