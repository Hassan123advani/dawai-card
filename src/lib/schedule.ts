import { addDays, atTime, dateKey, daysBetween, minutesOf } from './dates';
import type { DoseMap, DoseRecord, MedEntry, Settings, Slot } from './types';
import { SLOTS } from './types';

type Times = Settings['slotTimes'];

export const EMPTY_DOSE: DoseMap = { morning: 0, noon: 0, evening: 0, night: 0 };

export const perDay = (dose: DoseMap) => SLOTS.reduce((s, k) => s + dose[k], 0);

export const activeSlots = (dose: DoseMap) => SLOTS.filter((s) => dose[s] > 0);

/** Doctor's shorthand: 1+0+1, or four numbers when there is an evening dose. */
export const notation = (dose: DoseMap) => {
  const show = (n: number) => (n === 0.5 ? '½' : n % 1 ? `${Math.floor(n)}½` : String(n));
  const slots: Slot[] = dose.evening ? SLOTS : ['morning', 'noon', 'night'];
  return slots.map((s) => show(dose[s])).join('+');
};

/** Tablets for the whole course. An open-ended medicine is counted for 30 days. */
export const courseUnits = (e: Pick<MedEntry, 'dose' | 'days' | 'asNeeded'>) =>
  e.asNeeded ? 0 : Math.ceil(perDay(e.dose) * (e.days ?? 30));

export const doseKey = (entryId: string, date: string, slot: Slot) => `${entryId}|${date}|${slot}`;

/**
 * Is this dose part of the course?
 * A 5-day course saved in the evening starts with the night dose, so its last doses fall on day 6.
 * Counting doses in order keeps the total exactly what the doctor wrote.
 */
export function inCourse(e: MedEntry, date: string, slot: Slot): boolean {
  if (e.asNeeded || !(e.dose[slot] > 0)) return false;
  const slots = activeSlots(e.dose);
  const day = daysBetween(e.startDate, date);
  if (day < 0) return false;
  const skipped = slots.filter((s) => SLOTS.indexOf(s) < SLOTS.indexOf(e.startSlot)).length;
  const order = day * slots.length + slots.indexOf(slot) - skipped;
  return order >= 0 && (e.days === null || order < e.days * slots.length);
}

/** Last date with a dose, or null for an open-ended medicine. */
export function lastDate(e: MedEntry): string | null {
  if (e.days === null || e.asNeeded) return null;
  const full = addDays(e.startDate, e.days);
  return activeSlots(e.dose).some((s) => inCourse(e, full, s)) ? full : addDays(e.startDate, e.days - 1);
}

export const isFinished = (e: MedEntry, today = dateKey()) => {
  const end = lastDate(e);
  return e.stopped || (end !== null && end < today);
};

export type DoseStatus = 'taken' | 'skipped' | 'late' | 'due' | 'later';

export interface DoseEvent {
  key: string;
  entry: MedEntry;
  date: string;
  slot: Slot;
  at: number;
  units: number;
  status: DoseStatus;
  record?: DoseRecord;
}

const DUE_BEFORE = 45 * 60_000;
const LATE_AFTER = 60 * 60_000;

export function dayEvents(meds: MedEntry[], doses: Record<string, DoseRecord>, date: string, times: Times, now: number): DoseEvent[] {
  const out: DoseEvent[] = [];
  for (const slot of SLOTS) {
    for (const entry of meds) {
      if (!inCourse(entry, date, slot)) continue;
      const key = doseKey(entry.id, date, slot);
      const record = doses[key];
      // A stopped medicine keeps its history but shows nothing new.
      if (entry.stopped && !record) continue;
      const at = atTime(date, times[slot]);
      const status: DoseStatus = record ? record.status : now > at + LATE_AFTER ? 'late' : now >= at - DUE_BEFORE ? 'due' : 'later';
      out.push({ key, entry, date, slot, at, units: entry.dose[slot], status, record });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The group to act on now: due doses first, otherwise the next ones coming up (today or tomorrow). */
export function nextGroup(meds: MedEntry[], doses: Record<string, DoseRecord>, times: Times, now: number): DoseEvent[] {
  const today = dateKey(now);
  for (const date of [today, addDays(today, 1)]) {
    const open = dayEvents(meds, doses, date, times, now).filter((e) => e.status === 'due' || e.status === 'later');
    if (open.length) return open.filter((e) => e.at === open[0].at);
  }
  return [];
}

/** Which dose does a course start with, if it is saved right now? */
export function firstSlot(dose: DoseMap, times: Times, now: number): { startDate: string; startSlot: Slot } {
  const today = dateKey(now);
  const slots = activeSlots(dose);
  const next = slots.find((s) => atTime(today, times[s]) + LATE_AFTER > now);
  if (next) return { startDate: today, startSlot: next };
  return { startDate: addDays(today, 1), startSlot: slots[0] ?? 'morning' };
}

/** Tablets still to be taken from now to the end of the course (30 days when open-ended). */
export function unitsLeftToTake(e: MedEntry, doses: Record<string, DoseRecord>, today = dateKey()): number {
  if (e.asNeeded || e.stopped) return 0;
  const end = lastDate(e) ?? addDays(today, 29);
  let sum = 0;
  for (let d = e.startDate > today ? e.startDate : today; d <= end; d = addDays(d, 1)) {
    for (const s of activeSlots(e.dose)) if (inCourse(e, d, s) && !doses[doseKey(e.id, d, s)]) sum += e.dose[s];
  }
  return Math.ceil(sum);
}

export interface Refill {
  entry: MedEntry;
  /** Tablets missing to finish the course. */
  short: number;
  /** Full days the tablets at home will last. */
  daysLeft: number;
}

/** Medicines that will run out before the course ends, soonest first. */
export function refills(meds: MedEntry[], doses: Record<string, DoseRecord>, today = dateKey()): Refill[] {
  return meds
    .filter((e) => !isFinished(e, today) && !e.asNeeded)
    .map((entry) => ({
      entry,
      short: Math.max(0, unitsLeftToTake(entry, doses, today) - Math.floor(entry.have)),
      daysLeft: Math.floor(entry.have / perDay(entry.dose)),
    }))
    .filter((r) => r.short > 0 && r.daysLeft <= 3)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export interface DayScore {
  date: string;
  taken: number;
  due: number;
}

/** Doses taken out of doses that should have happened by now, for the last n days. */
export function history(meds: MedEntry[], doses: Record<string, DoseRecord>, times: Times, now: number, n = 7): DayScore[] {
  const today = dateKey(now);
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - n + 1);
    const past = dayEvents(meds, doses, date, times, now).filter((e) => e.status !== 'later' && e.status !== 'due');
    return { date, taken: past.filter((e) => e.status === 'taken').length, due: past.length };
  });
}

/** Hours from one dose to the next dose of the same medicine. Used to warn against doubling up. */
export function hoursToNext(e: MedEntry, date: string, slot: Slot, times: Times, now: number): number | null {
  const list: number[] = [];
  for (const d of [date, addDays(date, 1)]) for (const s of activeSlots(e.dose)) if (inCourse(e, d, s)) list.push(atTime(d, times[s]));
  const here = atTime(date, times[slot]);
  const next = list.filter((t) => t > here).sort((a, b) => a - b)[0];
  return next === undefined ? null : (next - now) / 3_600_000;
}

/** Slot times must stay in order, or "morning" could come after "night". */
export const timesInOrder = (t: Times) => SLOTS.every((s, i) => i === 0 || minutesOf(t[SLOTS[i - 1]]) < minutesOf(t[s]));
