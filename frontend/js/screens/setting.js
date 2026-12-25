// Tartibaat: likhai, awaaz, backup, project mode.
import * as db from '../db.js';
import * as cloud from '../cloud.js';
import * as account from '../account.js';
import { choose, google, googleBtn } from './login.js';
import * as voice from '../voice.js';
import { allClips, dateStr } from '../core.js';
import { go, refresh, render, screen, showError, talk } from '../app-core.js';
import { setLang } from '../i18n.js';
import { $, ask, btn, choice, day, door, download, field, html, ic, n, note, pickFile, raw, speak, toast, wa } from '../ui.js';

export const applySize = () => document.documentElement.classList.toggle('bara', db.get('size') === 'bari');
screen('setting', () => {
  const user = account.me(); const clash = db.get('clash'); const at = db.get('cloudat'); const code = db.get('cloudcode'); const when = (ms) => day(dateStr(new Date(ms)));
  return { title: 'ترتیبات اور بیک اپ', help: 'یہاں لکھائی بڑی کریں، اور اپنے کارڈ کا بیک اپ بنائیں تاکہ فون گم ہو تو کارڈ واپس آ جائے۔', p: ['Accessibility: 2 text size', 'Error prevention: backup, aur sab mitane se pehle sawal', 'Visibility: aakhri backup kab bana'],
    body: html`<h2>زبان <bdi>Language</bdi></h2>${choice('lang', [{ v: 'ur', t: html`<bdi class="keep">اردو</bdi>` }, { v: 'en', t: html`<bdi>English</bdi>` }], db.get('lang', 'ur'))}<h2>لکھائی کتنی بڑی ہو؟</h2><div data-p="Accessibility: 2 text sizes">${choice('size', [{ v: 'aam', t: 'عام', i: 'likhai' }, { v: 'bari', t: html`<span style="font-size:1.3em">بڑی</span>`, i: 'likhai' }], db.get('size', 'aam'))}</div>
      <section class="group"><h2>${ic('sunein')} آواز</h2>${voice.hasVoice() ? note('ok', 'اس فون میں اردو آواز موجود ہے۔', 'tick') : note('warn', html`اس فون میں اردو آواز نہیں ملی۔ یا تو اپنی آواز ریکارڈ کریں، یا اینڈرائڈ فون میں Settings، پھر Text-to-speech میں جا کر Urdu انسٹال کریں۔ ہندی یا انگریزی آواز سے ہم اردو نہیں پڑھواتے۔`)}<div class="row">${btn('bolo', 'آواز آزمائیں', { icon: 'sunein' })}</div>${door('#/awaazein', 'mic', 'ٹیم کی آواز ریکارڈ کریں', 'ایک دفعہ ریکارڈ، سب کارڈ بولیں گے')}</section>
      ${user ? html`<section class="group"><h2>${ic('mareez')} آپ کا اکاؤنٹ</h2><div class="note ok">${ic('tick')}<div><b>${user.name || 'گوگل اکاؤنٹ'}</b><br><bdi>${user.email}</bdi><br><small>${clash ? '' : db.get('dirty') ? 'نئی تبدیلی تھوڑی دیر میں محفوظ ہو جائے گی' : at ? html`آخری بیک اپ: ${when(at)}` : 'کارڈ بنتے ہی خود محفوظ ہو جائے گا'}</small></div></div>
        ${clash ? html`${note('warn', 'دوسرے فون پر بھی کارڈ بدلے ہیں، اس لیے خود بیک اپ رکا ہوا ہے۔ بتائیں کہ کیا رکھنا ہے۔', 'cloud')}<div class="row">${btn('milao', 'دونوں ملا دیں', { icon: 'wapas', cls: 'main' })}${btn('yehi', 'صرف اس فون والے رکھیں', { icon: 'phone' })}</div>` : btn('upar', 'ابھی بیک اپ کریں', { icon: 'cloud', cls: 'wide' })}
        <p><small>کارڈ فون پر ہی تالا لگا کر جاتے ہیں۔ لاگ اِن کی سہولت کے لیے چابی ہمارے سرور پر بھی بند رہتی ہے۔</small></p><div class="row">${btn('bahar', 'لاگ آؤٹ', { icon: 'aage' })}${btn('khatam', 'اکاؤنٹ اور بیک اپ مٹائیں', { icon: 'mitao', cls: 'red' })}</div></section>`
      : html`<section class="group"><h2>${ic('mareez')} گوگل اکاؤنٹ</h2><p>لاگ اِن کریں تو کارڈ خود محفوظ ہوتے رہیں گے اور نئے فون پر واپس آ جائیں گے۔</p>${googleBtn()}</section>
      <section class="group"><h2>${ic('cloud')} انٹرنیٹ پر بیک اپ</h2><p>کارڈ فون پر ہی تالا لگا کر بھیجے جاتے ہیں۔ کھولنے کا کوڈ صرف آپ کے پاس ہوتا ہے، ہمارے پاس بھی نہیں۔ <b>کوڈ گم ہوا تو بیک اپ نہیں کھل سکتا۔</b></p>
        ${code ? html`<div class="note ok" style="display:block;text-align:center">آپ کا کوڈ<div class="big-n" style="font-size:1.25rem;line-height:1.7" dir="ltr">${code}</div>${at ? html`<small>آخری بیک اپ: ${when(at)}</small>` : ''}</div><div class="row">${btn('upar', 'ابھی بیک اپ کریں', { icon: 'cloud', cls: 'main' })}${btn('copy', 'کوڈ کاپی کریں', { icon: 'kaghaz' })}</div>${btn('cmita', 'انٹرنیٹ سے بیک اپ مٹائیں', { icon: 'mitao', cls: 'red' })}` : btn('upar', 'پہلا بیک اپ بنائیں', { icon: 'cloud', cls: 'main wide' })}
        <details><summary>${ic('wapas')} نئے فون پر واپس لائیں</summary>${field('code', 'بیک اپ کا کوڈ', '', 'type="text" dir="ltr" autocapitalize="characters" maxlength="30"')}${btn('neeche', 'کارڈ واپس لائیں', { icon: 'wapas', cls: 'wide' })}</details></section>`}
      <section class="group"><h2>${ic('kaghaz')} بیک اپ فائل</h2><p>بغیر انٹرنیٹ کے۔ اس فائل پر تالا نہیں ہوتا، اس لیے سنبھال کر رکھیں۔</p><div class="row">${btn('file', 'فائل بنائیں', { icon: 'kaghaz' })}${btn('khol', 'فائل واپس لائیں', { icon: 'wapas' })}</div></section>
      <section class="group"><h2>${ic('sawal')} پروجیکٹ موڈ</h2><p>رپورٹ کے لیے: آن کریں تو ہر سکرین پر لکھا آئے گا کہ کون سا ڈیزائن اصول کہاں ہے۔</p>${choice('pm', [{ v: 'on', t: 'آن' }, { v: 'off', t: 'آف' }], db.get('pm') ? 'on' : 'off')}</section>
      <section class="group"><h2>${ic('lock')} آپ کا ڈیٹا</h2><p>کارڈ، تصویریں اور آواز صرف اسی فون میں ہیں۔ یاد دہانی چالو کریں تو ہمارے پاس صرف وقت جاتا ہے، دوا یا مریض کا نام نہیں۔</p>${btn('sab', 'اس فون سے سب کچھ مٹائیں', { icon: 'mitao', cls: 'red wide' })}</section>`,
    on: {
      google, milao: choose,
      async yehi(_, el) { if (!(await ask({ i: 'phone', title: 'صرف اس فون والے کارڈ رکھیں؟', text: 'انٹرنیٹ پر دوسرے فون والا بیک اپ اس سے بدل جائے گا۔', yes: 'اس فون والے رکھیں', bad: true }))) return; el.disabled = true; try { await account.useThis(); toast('بیک اپ ہو گیا'); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } refresh(); },
      async bahar() { if (db.get('dirty')) await account.autoBackup(true); if (!(await ask({ i: 'mareez', title: 'لاگ آؤٹ کریں؟', text: db.get('dirty') ? 'کچھ نئی تبدیلیاں ابھی محفوظ نہیں ہوئیں۔ اس فون کے کارڈ یہیں رہیں گے۔' : 'اس فون کے کارڈ یہیں رہیں گے۔ خود بیک اپ بند ہو جائے گا۔', yes: 'لاگ آؤٹ' }))) return; try { await account.logout(); toast('لاگ آؤٹ ہو گیا'); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } refresh(); },
      async khatam() { if (!(await ask({ i: 'mitao', title: 'اکاؤنٹ اور انٹرنیٹ والا بیک اپ مٹائیں؟', text: 'یہ واپس نہیں آ سکتا۔ اس فون کے کارڈ رہیں گے۔', yes: 'ہمیشہ کے لیے مٹائیں', bad: true }))) return; try { await account.erase(); toast('اکاؤنٹ اور بیک اپ مٹ گیا'); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } refresh(); },
      async lang({ v }) { await db.set('lang', v); setLang(v); render(); },
      async size({ v }) { await db.set('size', v); applySize(); refresh(); }, async pm({ v }) { await db.set('pm', v === 'on'); refresh(); },
      bolo: () => speak({ text: 'صبح، ایک گولی، کھانے کے بعد۔', clips: ['subah', 'ek-goli', 'khane-ke-baad'], loud: true }),
      async upar(_, el) { el.disabled = true; const c = code ?? cloud.newCode(); toast('بیک اپ جا رہا ہے۔ ایک دو منٹ لگ سکتے ہیں، سکرین کھلی رکھیں۔', { seconds: 60 }); try { await cloud.backupUp(c); toast(code ? 'بیک اپ ہو گیا' : 'بیک اپ ہو گیا۔ اب کوڈ کہیں لکھ لیں۔', { seconds: 7 }); } catch (e) { if (e.code === 'NEWER_BACKUP') await db.set('clash', true); toast(cloud.cloudText(e), { kind: 'bad', seconds: 7 }); } refresh(); },
      async copy() { await navigator.clipboard.writeText(code); toast('کوڈ کاپی ہو گیا۔ اسے کہیں محفوظ جگہ لکھ لیں۔'); },
      async cmita() { if (await ask({ i: 'cloud', title: 'انٹرنیٹ سے بیک اپ مٹائیں؟', text: 'فون والے کارڈ رہیں گے۔ یہ کوڈ پھر کام نہیں کرے گا۔', yes: 'بیک اپ مٹائیں', bad: true })) { try { await cloud.backupGone(code); toast('بیک اپ مٹ گیا'); } catch (e) { toast(cloud.cloudText(e), { kind: 'bad' }); } refresh(); } },
      async neeche(_, el) { const c = $('[name=code]').value; if (!cloud.validCode(c)) return showError('کوڈ پورا نہیں ہے۔ اس میں 20 حروف اور ہندسے ہوتے ہیں۔'); if (db.data.patients.length && !(await ask({ i: 'wapas', title: 'بیک اپ واپس لائیں؟', text: 'بیک اپ والے کارڈ آ جائیں گے۔ ایک ہی کارڈ دونوں جگہ ہو تو بیک اپ والا رہے گا۔', yes: 'واپس لائیں' }))) return undefined; el.disabled = true; toast('کارڈ آ رہے ہیں...', { seconds: 60 }); try { await cloud.backupDown(c); applySize(); toast('سب کارڈ واپس آ گئے'); return go('mere'); } catch (e) { el.disabled = false; return showError(e.name === 'OperationError' ? cloud.cloudText({ code: 'NOT_FOUND' }) : cloud.cloudText(e)); } },
      async file() { download(new Blob([JSON.stringify(await db.exportAll())], { type: 'application/json' }), `private-doctor-backup-${dateStr(new Date())}.json`); toast('فائل ڈاؤن لوڈ ہو گئی'); },
      async khol() { const f = await pickFile('.json,application/json'); if (!f) return; try { const j = JSON.parse(await f.text()); if (!(await ask({ i: 'wapas', title: 'اس فائل کے کارڈ واپس لائیں؟', text: `${j.patients?.length ?? 0} مریض، ${j.meds?.length ?? 0} دوائیں`, yes: 'واپس لائیں' }))) return; await db.importAll(j); applySize(); toast('سب کارڈ واپس آ گئے'); go('mere'); } catch { showError('یہ پرائیویٹ ڈاکٹر کی بیک اپ فائل نہیں ہے۔ صحیح فائل چنیں۔'); } },
      async sab() { const r = await ask({ i: 'mitao', title: 'سب کارڈ ہمیشہ کے لیے مٹائیں؟', text: 'یہ واپس نہیں آ سکتے۔ پہلے بیک اپ بنا لیں۔', body: field('ok', 'پکا کرنے کے لیے لکھیں: مٹائیں', '', 'type="text"'), yes: 'سب کچھ مٹائیں', bad: true }); if (r && ['مٹائیں', 'delete'].includes(r.ok?.trim().toLowerCase())) { if (db.get('device')) await cloud.turnOff().catch(() => {}); if (user) await account.logout().catch(() => {}); await db.wipe(); applySize(); go('home', true); toast('سب کچھ مٹ گیا'); } else if (r) toast('کچھ نہیں مٹا۔ لفظ "مٹائیں" نہیں لکھا تھا۔'); },
    } };
});

/* team ke clips: ek dafa record, har card bolne lagta hai */
let rec = null;
screen('awaazein', async () => {
  const have = new Set((await db.clipIds()).map((k) => k.slice(5))); const list = [...allClips(), ['theek', 'بالکل ٹھیک'], ['sab-ho-gayin', 'اس وقت کی سب دوائیں ہو گئیں']];
  return { title: 'ٹیم کی آواز', help: 'ہر لفظ کے سامنے مائیک دبا کر صاف آواز میں بولیں۔', p: ['Visibility: kitne clips baqi hain', 'Feedback: record hote hi sabz tick'],
    body: html`<p>ہر لفظ ایک دفعہ صاف بولیں۔ پھر ہر کارڈ آپ کی آواز میں بولے گا۔ جس جملے کا ایک بھی ٹکڑا نہ ہو، وہ ادھورا نہیں بولا جاتا۔</p><p class="big-n" style="text-align:center">${list.filter(([k]) => have.has(k)).length}/${list.length}</p><ul class="list">${list.map(([k, t]) => html`<li class="item"><div><b>${t}</b><br><small><bdi>${k}.mp3</bdi></small></div>${have.has(k) ? html`<button type="button" class="rnd" data-act="bolo" data-k="${k}" aria-label="${t} سنیں">${ic('sunein')}</button>` : ''}<button type="button" class="rnd" style="${rec?.k === k ? 'background:#B3261E;color:#fff' : ''}" data-act="rec" data-k="${k}" aria-label="${t} ${rec?.k === k ? 'روکیں' : 'ریکارڈ کریں'}">${ic(rec?.k === k ? 'ruko' : have.has(k) ? 'tick' : 'mic')}</button></li>`)}</ul>`,
    on: {
      bolo: ({ k }) => talk({ clips: [k] }),
      async rec({ k }) { if (rec) { const r = rec; rec = null; const b = await r.r.stop(); if (b.size > 500) await db.saveBlob(b, `clip:${r.k}`); if (r.k === k) return refresh(); } try { rec = { k, r: await voice.recorder() }; } catch { toast('مائیک کی اجازت نہیں ملی۔ براؤزر کی ترتیبات میں اجازت دیں۔', { kind: 'bad' }); } return refresh(); },
    }, after: () => () => { if (rec && !location.hash.includes('awaazein')) { rec.r.stop(); rec = null; } } };
});
export { n, raw, wa };
