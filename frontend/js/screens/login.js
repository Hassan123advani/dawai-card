// Login: Google ke saath, ya baghair login ke. Dono raaste ek hi screen par.
import * as db from '../db.js';
import * as account from '../account.js';
import { cloudText } from '../cloud.js';
import { applySize } from './setting.js';
import { go, render, screen, showError } from '../app-core.js';
import { ask, band, btn, html, ic, note, raw, toast } from '../ui.js';

const G = raw('<svg class="ic" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>');
export const googleBtn = () => html`<button type="button" class="btn google wide" data-act="google">${G}<span>گوگل کے ساتھ جاری رکھیں</span></button>`;
export async function google(_, el) {
  if (!navigator.onLine) return showError(cloudText({ code: 'OFFLINE' }));
  el.disabled = true; toast('گوگل کھل رہا ہے۔ پہلی دفعہ ایک منٹ لگ سکتا ہے۔', { seconds: 75 });
  try { await account.start(); } catch (e) { el.disabled = false; showError(cloudText(e)); }
  return undefined;
}
async function skip() { await db.set('loginseen', true); go('home', true); }

screen('login', (step) => {
  if (step === 'wapas') {
    return { title: 'لاگ اِن', help: 'لاگ اِن ہو رہا ہے۔ تھوڑا انتظار کریں۔', body: html`<div class="fin">${ic('ghari')}<h2>لاگ اِن ہو رہا ہے</h2><p>آپ کے کارڈ دیکھ رہے ہیں۔ سکرین کھلی رکھیں۔</p></div>`,
      after() { account.finish().then(done).catch((e) => { go('login', true); setTimeout(() => showError(cloudText(e)), 300); }); } };
  }
  if (account.me()) { go('setting', true); return null; }
  return {
    title: 'لاگ اِن', help: 'گوگل کے ساتھ لاگ اِن کریں تو کارڈ محفوظ رہیں گے۔ یا بغیر لاگ اِن کے چلائیں۔', back: skip,
    p: ['Simplicity: sirf 2 raaste', 'Error prevention: login lazmi nahi, koi atakta nahi', 'Visibility: login se kya milega aur kya nahi jayega, saaf likha hai'],
    body: html`${band()}<h2 class="q">فون گم ہو جائے تب بھی کارڈ محفوظ</h2><ul class="bul"><li>${ic('cloud')}<span>لاگ اِن کریں تو کارڈ خود محفوظ ہوتے رہیں گے۔</span></li><li>${ic('wapas')}<span>نئے فون پر اسی گوگل اکاؤنٹ سے سب کارڈ واپس آ جائیں گے۔</span></li><li>${ic('lock')}<span>کارڈ تالا لگا کر جاتے ہیں۔ ہم آپ کا نام اور ای میل اپنے پاس نہیں رکھتے۔</span></li></ul>`,
    foot: html`${googleBtn()}${btn('skip', 'بغیر لاگ اِن چلائیں', { icon: 'aage' })}`, on: { google, skip },
  };
});
async function done(how) {
  applySize();
  if (how === 'poocho') { go('home', true); return choose(); }
  go(how === 'wapas' ? 'mere' : 'home', true); toast(how === 'wapas' ? 'لاگ اِن ہو گیا۔ آپ کے سب کارڈ واپس آ گئے۔' : 'لاگ اِن ہو گیا۔ اب کارڈ خود محفوظ ہوتے رہیں گے۔', { seconds: 7 }); return undefined;
}
export async function choose() {
  const r = await ask({ i: 'cloud', title: 'اس اکاؤنٹ میں پہلے سے کارڈ ہیں', text: 'دوسرے فون کے کارڈ یہاں بھی لے آئیں؟ اس فون کے کارڈ بھی رہیں گے۔ ایک ہی کارڈ دونوں جگہ ہو تو دوسرے فون والا رکھا جائے گا۔', yes: 'دونوں ملا دیں', no: 'ابھی نہیں' });
  if (!r) return;
  toast('کارڈ آ رہے ہیں...', { seconds: 60 });
  try { await account.useOther(); toast('سب کارڈ آ گئے'); go('mere'); } catch (e) { toast(cloudText(e), { kind: 'bad', seconds: 7 }); render(); }
}
