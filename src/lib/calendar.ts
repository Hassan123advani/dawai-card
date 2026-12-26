import { findMed } from '../data/medicines';
import { addDays, atTime, dateKey } from './dates';
import { formWord, half } from './format';
import { SLOT_NAME } from '../data/words';
import { activeSlots, inCourse, isFinished } from './schedule';
import type { MedEntry, Settings, Slot } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
};
const escape = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

/** Calendar lines may not be longer than 75 bytes. Longer ones continue on the next line after a space. */
const fold = (line: string) => line.replace(/(.{70})(?=.)/gu, '$1\r\n ');

/** First upcoming date for one slot, and how many daily doses follow it. Open-ended medicines get 90 days. */
function upcoming(e: MedEntry, slot: Slot, times: Settings['slotTimes'], now: number): { first: string; count: number } | null {
  let first: string | null = null;
  let count = 0;
  const start = e.startDate > dateKey(now) ? e.startDate : dateKey(now);
  for (let i = 0; i < (e.days === null ? 90 : e.days + 2); i++) {
    const d = addDays(start, i);
    if (!inCourse(e, d, slot) || atTime(d, times[slot]) < now) continue;
    first ??= d;
    count++;
  }
  return first ? { first, count } : null;
}

/**
 * A calendar file with an alarm for every dose. Once opened on a phone,
 * the phone itself rings, even when this website is closed or there is no internet.
 */
export function calendarFile(meds: MedEntry[], times: Settings['slotTimes'], now = Date.now()): string {
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nuskha//Medicine times//EN', 'CALSCALE:GREGORIAN'];
  const utc = new Date(now).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const today = dateKey(now);
  for (const e of meds) {
    if (e.asNeeded || isFinished(e, today)) continue;
    const m = findMed(e.medId);
    for (const slot of activeSlots(e.dose)) {
      const range = upcoming(e, slot, times, now);
      if (!range) continue;
      const start = atTime(range.first, times[slot]);
      out.push(
        'BEGIN:VEVENT',
        `UID:${e.id}-${slot}@nuskha`,
        `DTSTAMP:${utc}`,
        `DTSTART:${stamp(start)}`,
        'DURATION:PT10M',
        `RRULE:FREQ=DAILY;COUNT=${range.count}`,
        fold(`SUMMARY:${escape(`${e.name} ${e.strength}: ${half(e.dose[slot])} ${formWord(m?.form, e.dose[slot], 'en')}`)}`),
        fold(
          `DESCRIPTION:${escape(`${SLOT_NAME[slot].en} dose${e.food === 'any' ? '' : e.food === 'after' ? ', after food' : ', before food'}. Follow your doctor's prescription.`)}`,
        ),
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        fold(`DESCRIPTION:${escape(`Take ${e.name}`)}`),
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT',
      );
    }
  }
  out.push('END:VCALENDAR');
  return out.join('\r\n');
}
