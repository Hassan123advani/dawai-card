// Li, wapas, chhooti: ek hi jagah taake mareez aur helper dono screens par ek jaisa ho.
import * as db from './db.js';
import * as cloud from './cloud.js';
import { FORMS, currentSlot, doseState, dosesOf, dueMeds, logId, medDay, slotsOf } from './core.js';
import { $$, amountOf } from './ui.js';
import { sentence } from './core.js';
import { talk } from './app-core.js';

const lock = new Set();
export async function take(m, slot, day = medDay()) {
  const id = slot === 'prn' ? `${day}|prn|${m.id}|${Date.now()}` : logId(day, slot, m.id);
  if (lock.has(id) || (slot !== 'prn' && db.data.logs.get(id)?.at)) return null; // do dafa dabane se do dafa nahi
  lock.add(id);
  try {
    const p = db.patient(m.patientId); const n = amountOf(m, slot, p); const used = FORMS[m.form].count && m.stock != null ? Math.min(n, m.stock) : 0;
    const row = { id, patientId: m.patientId, medId: m.id, day, slot, at: Date.now(), n, used };
    await db.saveLog(row); if (used) await db.saveMed({ ...db.med(m.id), stock: m.stock - used });
    if (slot !== 'prn' && dueMeds(db.medsOf(p.id), slot, p, day).every((x) => db.data.logs.get(logId(day, slot, x.id))?.at)) cloud.mark(slot, true, day);
    return row;
  } finally { lock.delete(id); }
}
export async function untake(row) {
  await db.dropLog(row.id); const m = db.med(row.medId);
  if (m && row.used) await db.saveMed({ ...m, stock: m.stock + row.used });
  if (row.slot !== 'prn') cloud.mark(row.slot, false, row.day);
}
export const reason = (m, slot, day, why) => db.saveLog({ id: logId(day, slot, m.id), patientId: m.patientId, medId: m.id, day, slot, reason: why });
export function state(m, slot, day, p) { const log = db.data.logs.get(logId(day, slot, m.id)); return { log, is: doseState({ log, med: m, slot, day, patient: p }) }; }
/** Is waqt ki dawaiyan jo abhi nahi li gayin. */
export function pending(p, now = new Date()) {
  const slot = currentSlot(p, now); const day = medDay(now);
  return { slot, day, list: slot ? dueMeds(db.medsOf(p.id), slot, p, day).filter((m) => !db.data.logs.get(logId(day, slot, m.id))?.at) : [] };
}
export const lastPrn = (m) => [...db.data.logs.values()].filter((l) => l.medId === m.id && l.slot === 'prn').sort((a, b) => b.at - a.at)[0];
export const lines = (meds, p) => [...slotsOf(p).flatMap((s) => meds.filter((m) => m.freq !== 'prn' && dosesOf(m, p)[s] > 0).map((m) => [m, s])), ...meds.filter((m) => m.freq === 'prn').map((m) => [m, 'prn'])].map(([m, s]) => ({ ...sentence(m, s, p), voice: m.voice, key: `${s}|${m.id}` }));
/** Bolte waqt wohi dawai roshan. */
export const speakLines = (list) => talk(list, (x) => { for (const el of $$('.med')) { const on = Boolean(x) && el.dataset.key === x.key; el.classList.toggle('speaking', on); if (on) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } });
