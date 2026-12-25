// App khuli ho to waqt par bari screen aur ghanti. Band ho to ye kaam notification aur calendar karte hain.
import * as db from './db.js';
import * as voice from './voice.js';
import { SLOTS, dueMeds, logId, medDay, sentence, slotsOf } from './core.js';
import { go } from './app-core.js';
import { $, html, ic, raw, time } from './ui.js';

let open = false; const again = new Map();
const minutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export function startAlarm() { setInterval(check, 15000); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); check(); }
export function check(now = new Date()) {
  if (open || document.hidden) return;
  const day = medDay(now); const rung = db.get('rung', {}); const mode = db.get('mode'); const at = now.getHours() * 60 + now.getMinutes();
  for (const p of db.data.patients) {
    if (mode && p.id !== mode) continue;
    for (const slot of slotsOf(p)) {
      const t = p.times?.[slot]?.t; if (!t) continue; const id = `${day}|${p.id}|${slot}`; const late = at - minutes(t);
      const snooze = again.get(id); const ring = snooze ? Date.now() >= snooze : late >= 0 && late <= 15 && !rung[id];
      if (!ring) continue;
      const list = dueMeds(db.medsOf(p.id), slot, p, day).filter((m) => !db.data.logs.get(logId(day, slot, m.id))?.at);
      again.delete(id); db.set('rung', { ...Object.fromEntries(Object.entries(rung).filter(([k]) => k.startsWith(day))), [id]: 1 });
      if (list.length) { show(p, slot, list, t, id); return; }
    }
  }
}
function show(p, slot, list, t, id) {
  open = true; const s = SLOTS[slot]; const layer = $('#layer'); $('#app').inert = true;
  layer.innerHTML = String(html`<div class="alarm" role="alertdialog" aria-modal="true" aria-label="دوا کا وقت" ${raw(`style="--c:${s.bg};--i:${s.ink}"`)}>${ic(s.icon)}<h2>دوا کا وقت</h2><p style="font-size:1.4rem">${p.name}، ${s.name} ${time(t)}</p>${p.times[slot].cue ? html`<p>${p.times[slot].cue}</p>` : ''}<button type="button" class="btn main big" data-x="go">${ic('tick')}<span>دوا دیکھیں</span></button><button type="button" class="btn" data-x="no">${ic('ghari')}<span>ابھی نہیں</span></button></div>`);
  const quiet = voice.bell(); navigator.vibrate?.([400, 200, 400, 200, 400]);
  const talkId = setTimeout(() => voice.say(list.map((m) => ({ ...sentence(m, slot, p), voice: m.voice }))), 2600);
  const end = () => { open = false; quiet(); clearTimeout(talkId); voice.stop(); layer.innerHTML = ''; $('#app').inert = false; };
  layer.querySelector('[data-x=go]').onclick = () => { end(); go(db.get('mode') ? `mareez/${p.id}` : `aaj/${p.id}`); };
  layer.querySelector('[data-x=no]').onclick = () => { end(); again.set(id, Date.now() + 10 * 60000); };
  layer.querySelector('[data-x=go]').focus();
}
