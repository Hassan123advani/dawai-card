// Screens ka raasta, neeche-oopar ke hisse aur tap sunna.
import * as db from './db.js';
import * as voice from './voice.js';
import { isEn, setLang, t } from './i18n.js';
import { $, dismissLayer, html, hydrate, ic, raw, speak, staleToast, toast } from './ui.js';

const screens = {};
/** def: { title, help, body, foot, on, input, after, p, step, bare, back } */
export const screen = (name, make) => { screens[name] = make; };
export const go = (path, replace = false) => { const h = `#/${path}`; if (replace) { history.replaceState(null, '', h); render(); } else if (location.hash === h) render(); else location.hash = h; };
export const back = () => (history.length > 1 ? history.back() : go('home', true));

let now = null; let cleanup = null; let drawn = 0; let longTalk = false;
export const route = () => { const [name, ...args] = decodeURI(location.hash.replace(/^#\/?/, '')).split('/'); return { name: name || 'home', args }; };
const PATIENT_ONLY = ['mareez', 'madad'];

export async function render({ keep = false } = {}) {
  const id = ++drawn;
  let { name, args } = route();
  if (location.hash.startsWith('#k=')) { name = 'qrcard'; args = [location.hash.slice(3)]; }
  const mode = db.get('mode');
  if (mode && db.patient(mode) && (!PATIENT_ONLY.includes(name) || args[0] !== mode)) { history.replaceState(null, '', `#/mareez/${mode}`); name = 'mareez'; args = [mode]; }
  const make = screens[name] ?? screens.home;
  const def = await make(...args);
  if (id !== drawn) return;
  if (!def) return; // screen ne khud kahin aur bhej diya
  cleanup?.(); cleanup = null;
  if (!keep) { staleToast(); if (longTalk) voice.stop(); longTalk = false; }
  now = def; const y = scrollY;
  const pm = db.get('pm', false); document.body.classList.toggle('pm', pm);
  document.body.classList.toggle('mareez', Boolean(def.bare)); $('#app').classList.toggle('wide-home', name === 'home');
  document.title = def.title && def.title !== 'پرائیویٹ ڈاکٹر' ? `${t(String(def.title))} | ${t('پرائیویٹ ڈاکٹر')}` : t('پرائیویٹ ڈاکٹر');
  const top = $('#top'); top.hidden = Boolean(def.bare);
  if (pm) top.dataset.p = 'Visibility: jagah, qadam aur awaaz hamesha oopar'; else delete top.dataset.p;
  top.innerHTML = String(html`<div class="top-r">${name === 'home' || name === 'login' ? html`<button type="button" class="rnd lang" data-act="_lang" aria-label="${isEn() ? 'اردو میں دیکھیں' : 'English'}"><bdi>${isEn() ? 'اردو' : 'EN'}</bdi></button>` : html`<button type="button" class="rnd" data-act="_back" aria-label="واپس">${ic('peeche')}</button>`}<h1>${def.title}</h1><button type="button" class="rnd speak" data-act="_help" aria-label="یہ صفحہ سنیں">${ic('sunein')}</button></div>
    ${def.step ? html`<div class="steps"><span>قدم <bdi>${def.step}/3</bdi></span><ol aria-hidden="true">${[1, 2, 3].map((i) => html`<li class="${i <= def.step ? 'on' : ''}"></li>`)}</ol>${def.sub ? html`<span>${def.sub}</span>` : ''}</div>` : ''}`);
  const view = $('#view'); view.innerHTML = String(html`${def.body}${pm && def.p ? html`<div class="pm-list"><b>Is screen ke design principles</b><ul>${def.p.map((t) => html`<li>${t}</li>`)}</ul></div>` : ''}`);
  const foot = $('#foot'); foot.innerHTML = String(def.foot ?? ''); if (pm && def.foot) foot.dataset.p = 'Consistency + Affordance: agla button hamesha yahin, ubhra hua'; else delete foot.dataset.p;
  await hydrate($('#app'));
  if (id !== drawn) return;
  if (keep) scrollTo(0, y); else { scrollTo(0, 0); view.focus({ preventScroll: true }); }
  cleanup = (await def.after?.(view)) ?? null;
}
// Ungli button par ho to screen dobara na bane, warna tap zaya ho jata hai (khana likh kar foran "Aage" dabana).
let pressing = false; let waiting = null; let wake = null;
addEventListener('pointerdown', () => { pressing = true; }, true);
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (waiting) { const done = wake; waiting = wake = null; render({ keep: true }).then(done); } }, 60), true);
export const refresh = () => { if (pressing) { waiting ??= new Promise((ok) => { wake = ok; }); return waiting; } return render({ keep: true }); };
/** Lambi baat (poora card): screen badle to ruk jaye. */
export async function talk(list, onStart) { longTalk = true; return voice.say(list, onStart); }

const SILENT = new Set(['_help', '_back', '_lang', 'sunein', 'rec', 'bajao', 'bolo']);
document.addEventListener('click', async (e) => {
  voice.wakeSound();
  const el = e.target.closest('[data-act],a.door,a.btn');
  if (!el || el.disabled || el.closest('#layer')) return;
  const act = el.dataset.act;
  if (!SILENT.has(act)) { const say = el.dataset.say ?? (el.querySelector('.ic') ? el.querySelector('span:not(.door-ic),b')?.textContent : null); if (say) speak(say); }
  if (!act) return;
  if (act === '_back') { now?.back ? now.back() : back(); return; }
  if (act === '_help') { help(); return; }
  if (act === '_lang') { await db.set('lang', isEn() ? 'ur' : 'en'); setLang(db.get('lang')); render(); return; }
  try { await now?.on?.[act]?.(el.dataset, el, e); } catch (err) { console.error(err); toast('یہ کام نہیں ہوا۔ دوبارہ دبائیں۔', { kind: 'bad' }); }
});
document.addEventListener('input', (e) => { if (e.target.name && !e.target.closest('#layer')) now?.input?.(e.target.name, e.target.value, e.target); });
document.addEventListener('change', (e) => { if (e.target.name && !e.target.closest('#layer')) now?.change?.(e.target.name, e.target.value, e.target); });

async function help() {
  const text = now?.help ?? ''; toast(text, { seconds: 9 });
  longTalk = true; await speak({ text, clips: [`madad-${route().name}`] });
}
addEventListener('hashchange', () => { if (dismissLayer()) { /* back ne sawal band kiya */ } render(); });

/** Ghalti wala khana dikhao, wajah batao aur bolo. */
export function showError(message) {
  const v = $('#view'); $('.err', v)?.remove();
  v.insertAdjacentHTML('afterbegin', String(html`<div class="err" role="alert">${ic('khatra')}<span>${message}</span></div>`));
  scrollTo({ top: 0 }); speak(message);
}
export { raw };
