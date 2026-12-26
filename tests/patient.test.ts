import { describe, expect, it } from 'vitest';
import { MEDICINES, med, sameSalt } from '../src/data/medicines';
import { calendarFile } from '../src/lib/calendar';
import { findClashes, type ClashInput } from '../src/lib/clashes';
import { addDays, atTime, dateKey } from '../src/lib/dates';
import { matchMedicine, searchMedicines } from '../src/lib/match';
import { readLine, readPrescription, rowSure, tightDose, type OcrLine } from '../src/lib/parse';
import {
  courseUnits,
  dayEvents,
  doseKey,
  firstSlot,
  history,
  inCourse,
  isFinished,
  lastDate,
  nextGroup,
  notation,
  refills,
  unitsLeftToTake,
} from '../src/lib/schedule';
import type { DoseMap, MedEntry, Slot } from '../src/lib/types';
import { SLOTS } from '../src/lib/types';
import { withHolds } from '../src/lib/inventory';
import { doseInUrdu } from '../src/lib/urdu';

const times = { morning: '08:00', noon: '14:00', evening: '18:00', night: '21:00' };
const dose = (m: number, n: number, e: number, k: number): DoseMap => ({ morning: m, noon: n, evening: e, night: k });

const entry = (p: Partial<MedEntry> = {}): MedEntry => ({
  id: 'e1',
  rxId: null,
  medId: 'panadol-500',
  name: 'Panadol',
  strength: '500 mg',
  dose: dose(1, 0, 0, 1),
  food: 'after',
  asNeeded: false,
  startDate: '2026-12-26',
  startSlot: 'morning',
  days: 5,
  have: 10,
  stopped: false,
  createdAt: 0,
  ...p,
});

const line = (text: string, confidence = 95): OcrLine => {
  const box = { x0: 0, y0: 0, x1: 100, y1: 20 };
  return { text, confidence, box, words: text.split(/\s+/).map((t) => ({ text: t, confidence, box })) };
};

const countDoses = (e: MedEntry) => {
  let n = 0;
  for (let i = -1; i < 12; i++) for (const s of SLOTS) if (inCourse(e, addDays(e.startDate, i), s)) n++;
  return n;
};

describe('dose schedule', () => {
  it('writes and counts the doctor shorthand', () => {
    expect(notation(dose(1, 0, 0, 1))).toBe('1+0+1');
    expect(notation(dose(1, 1, 1, 1))).toBe('1+1+1+1');
    expect(notation(dose(0.5, 0, 0, 1.5))).toBe('½+0+1½');
    expect(courseUnits(entry())).toBe(10);
    expect(courseUnits(entry({ dose: dose(0.5, 0, 0, 0), days: 5 }))).toBe(3);
    expect(courseUnits(entry({ days: null }))).toBe(60);
  });

  it('gives exactly the prescribed number of doses, whenever the course starts', () => {
    for (const startSlot of ['morning', 'noon', 'night'] as Slot[]) expect(countDoses(entry({ startSlot }))).toBe(10);
    const late = entry({ startSlot: 'night' });
    expect(inCourse(late, '2026-12-26', 'morning')).toBe(false);
    expect(inCourse(late, '2026-12-26', 'night')).toBe(true);
    expect(inCourse(late, '2026-12-31', 'morning')).toBe(true);
    expect(inCourse(late, '2026-12-31', 'night')).toBe(false);
    expect(lastDate(late)).toBe('2026-12-31');
    expect(lastDate(entry())).toBe('2026-12-30');
    expect(isFinished(entry(), '2026-12-31')).toBe(true);
    expect(isFinished(late, '2026-12-31')).toBe(false);
  });

  it('starts with the next dose, not with doses that already passed', () => {
    expect(firstSlot(dose(1, 0, 0, 1), times, atTime('2026-12-26', '17:00'))).toEqual({ startDate: '2026-12-26', startSlot: 'night' });
    expect(firstSlot(dose(1, 0, 0, 1), times, atTime('2026-12-26', '23:30'))).toEqual({ startDate: '2026-12-27', startSlot: 'morning' });
    expect(firstSlot(dose(1, 0, 0, 1), times, atTime('2026-12-26', '08:30')).startSlot).toBe('morning');
  });

  it('knows what is taken, late, due and later', () => {
    const e = entry({ dose: dose(1, 1, 0, 1) });
    const now = atTime('2026-12-26', '14:10');
    const doses = { [doseKey('e1', '2026-12-26', 'morning')]: { status: 'taken' as const, at: 0, units: 1 } };
    expect(dayEvents([e], doses, '2026-12-26', times, now).map((x) => x.status)).toEqual(['taken', 'due', 'later']);
    expect(dayEvents([e], {}, '2026-12-26', times, atTime('2026-12-26', '15:30')).map((x) => x.status)).toEqual(['late', 'late', 'later']);
    expect(nextGroup([e], doses, times, now)[0].slot).toBe('noon');
    expect(nextGroup([e], {}, times, atTime('2026-12-26', '23:00'))[0].date).toBe('2026-12-27');
  });

  it('counts tablets left and warns before they run out', () => {
    const e = entry({ have: 4 });
    expect(unitsLeftToTake(e, {}, '2026-12-26')).toBe(10);
    expect(refills([e], {}, '2026-12-26')).toMatchObject([{ short: 6, daysLeft: 2 }]);
    expect(refills([entry({ have: 10 })], {}, '2026-12-26')).toEqual([]);
    expect(refills([entry({ have: 0, stopped: true })], {}, '2026-12-26')).toEqual([]);
  });

  it('scores only doses that should have happened', () => {
    const e = entry();
    const now = atTime('2026-12-27', '12:00');
    const doses = { [doseKey('e1', '2026-12-26', 'morning')]: { status: 'taken' as const, at: 0, units: 1 } };
    expect(history([e], doses, times, now, 2)).toEqual([
      { date: '2026-12-26', taken: 1, due: 2 },
      { date: '2026-12-27', taken: 0, due: 1 },
    ]);
  });

  it('says the dose in Urdu', () => {
    expect(doseInUrdu(dose(1, 0, 0, 2), 'after', 'tablet')).toBe('صبح ایک گولی، رات دو گولیاں، کھانے کے بعد');
    expect(doseInUrdu(dose(0.5, 0, 0, 0), 'any', 'tablet')).toBe('صبح آدھی گولی');
  });

  it('makes a calendar with one alarm series per dose time', () => {
    const now = atTime('2026-12-26', '17:00');
    const ics = calendarFile([entry({ startSlot: 'night' })], times, now);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics.match(/COUNT=5/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20261226T210000');
    expect(ics).toContain('DTSTART:20261227T080000');
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});

describe('reading a prescription', () => {
  it('reads a clean printed line', () => {
    const r = readLine(line('Tab. Augmentin 625 mg   1+0+1   5 days   after meal'))!;
    expect(r).toMatchObject({ medId: 'augmentin-625', dose: dose(1, 0, 0, 1), days: 5, food: 'after', asNeeded: false });
    expect(rowSure(r)).toBe('clear');
  });

  it('accepts common spellings of dose and length', () => {
    expect(readLine(line('Tab Panadol 500mg TDS x 3 days'))).toMatchObject({ medId: 'panadol-500', dose: dose(1, 1, 0, 1), days: 3 });
    expect(readLine(line('Cap. Risek 20mg OD 2 weeks empty stomach'))).toMatchObject({ medId: 'risek-20', days: 14, food: 'before' });
    expect(readLine(line('Tab. Brufen 400 mg SOS'))).toMatchObject({ medId: 'brufen-400', asNeeded: true });
    expect(readLine(line('1) Tab Getryl 2 mg 1-0-0 1 month'))).toMatchObject({ medId: 'getryl-2', dose: dose(1, 0, 0, 0), days: 30 });
    expect(readLine(line('Tab. CaC-1000 Plus   1+0+0   30 days'))).toMatchObject({ medId: 'cac-1000', days: 30 });
    expect(readLine(line('Tab Panadol 500 1+1+1+1 5 days'))).toMatchObject({ medId: 'panadol-500', dose: dose(1, 1, 1, 1) });
  });

  it('never calls a blurred reading clear', () => {
    const plus = readLine(line('Tab. Brufen 400 mg 14041 3 days'))!;
    expect(plus.dose).toEqual(dose(1, 0, 0, 1));
    expect(rowSure(plus)).not.toBe('clear');
    const letters = readLine(line('Tab. Brufen 400 mg l+O+1 3 days'))!;
    expect(letters.dose).toEqual(dose(1, 0, 0, 1));
    expect(rowSure(letters)).not.toBe('clear');
    expect(rowSure(readLine(line('Tab. Zyrtee 10 mg 0+0+1 5 days', 55))!)).not.toBe('clear');
  });

  it('never builds a dose out of the number of days', () => {
    const cut = readLine(line('Tab. Brufen 400 mg 1+0+ 3 days after meal'))!;
    expect(cut.dose).toEqual(dose(0, 0, 0, 0));
    expect(cut.sure.dose).toBe('unsure');
    expect(cut.days).toBe(3);
    expect(readLine(line('Tab. Brufen 400 mg 1+0+ 2 weeks'))!.dose).toEqual(dose(0, 0, 0, 0));
    expect(readLine(line('Tab. Brufen 400 mg 1+1+1 + 3 days'))!.dose).toEqual(dose(1, 1, 0, 1));
    expect(readLine(line('Tab. Brufen 400 mg 1+0+ 3 after meal'))!.dose).toEqual(dose(0, 0, 0, 0));
    expect(readLine(line('Tab. Brufen 400 mg 1 + 0 + 1 for 3 days'))!.dose).toEqual(dose(1, 0, 0, 1));
    expect(readLine({ ...line('Tab. Brufen 400 mg 1+0+ 3 days'), closer: '1+0+ 3 0' })!.dose).toEqual(dose(0, 0, 0, 0));
  });

  it('uses the closer look only as a guess to be checked', () => {
    const r = readLine({ ...line('Tab. Arinac Forte 1+0+ S days'), closer: '1+0+1' })!;
    expect(r).toMatchObject({ medId: 'arinac-forte', dose: dose(1, 0, 0, 1), days: 5 });
    expect(r.sure.dose).toBe('check');
    expect(r.sure.days).toBe('check');
    expect(['1+0+]', '|+0+|', ' 1+0+1\n'].map(tightDose)).toEqual(['1+0+1', '1+0+1', '1+0+1']);
    expect(['1+0+', '1+0+ 3', '+0+1', '1+0+15', 'oe'].map(tightDose)).toEqual([null, null, null, null, null]);
  });

  it('stops at a strength the brand does not have', () => {
    const r = readLine(line('Tab. Augmentin 1000 mg 1+0+1 5 days'))!;
    expect(r.strengthClash).toBe('1000 mg');
    expect(rowSure(r)).toBe('unsure');
  });

  it('asks when the dose or the days are missing', () => {
    expect(readLine(line('Tab. Panadol 500 mg'))!.sure).toMatchObject({ dose: 'unsure', days: 'unsure' });
  });

  it('keeps an unknown medicine as written, and skips the rest of the page', () => {
    const rows = readPrescription([
      line('Practice Clinic'),
      line('Sample paper for testing. Not a real patient or doctor.'),
      line('Rx'),
      line('Tab. Xylophonex 50 mg 1+0+1 5 days'),
      line('Signature'),
      line('Date 26 Dec 2026'),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ medId: null, name: 'Xylophonex', strength: '50 mg' });
  });

  it('finds medicines by misspelling, salt and barcode', () => {
    expect(searchMedicines('panadl')[0].id).toBe('panadol-500');
    expect(searchMedicines('paracetamol').map((m) => m.id)).toEqual(expect.arrayContaining(['panadol-500', 'calpol-500']));
    expect(searchMedicines(med('zyrtec-10').barcode)).toHaveLength(1);
    expect(matchMedicine('Augmentin', '375 mg')[0].med.id).toBe('augmentin-375');
    expect(new Set(MEDICINES.map((m) => m.barcode)).size).toBe(MEDICINES.length);
  });

  it('offers only the same salt in the same strength', () => {
    expect(sameSalt('augmentin-625')).toEqual([]);
    expect(sameSalt('risek-20').map((m) => m.id)).toEqual(['losec-20']);
    for (const m of MEDICINES)
      for (const x of sameSalt(m.id)) expect([x.generic, x.strength, x.form]).toEqual([m.generic, m.strength, m.form]);
  });
});

describe('clash warnings', () => {
  const c = (medId: string, d: DoseMap, asNeeded = false): ClashInput => ({ id: medId, medId, name: med(medId).brand, dose: d, asNeeded });
  const am = dose(1, 0, 0, 0);

  it('warns about a hidden double dose', () => {
    expect(findClashes([c('panadol-500', am), c('calpol-500', am)], times)[0].kind).toBe('same-salt');
    expect(findClashes([c('brufen-400', am), c('arinac-forte', am)], times)[0].say.en).toContain('Ibuprofen');
  });

  it('warns about thyroid medicine with calcium, and offers a time that works', () => {
    const [clash] = findClashes([c('thyroxine-50', am), c('cac-1000', am)], times);
    expect(clash).toMatchObject({ kind: 'gap', move: { id: 'cac-1000', from: 'morning', to: 'noon' } });
    expect(findClashes([c('thyroxine-50', am), c('cac-1000', dose(0, 1, 0, 0))], times)).toEqual([]);
  });

  it('respects the uneven gap of ciprofloxacin', () => {
    // 8:00 and 21:00 antibiotic, 14:00 calcium: 6 h before is fine, and 7 h after is fine.
    expect(findClashes([c('ciproxin-500', dose(1, 0, 0, 1)), c('cac-1000', dose(0, 1, 0, 0))], times)).toEqual([]);
    expect(findClashes([c('ciproxin-500', dose(1, 0, 0, 1)), c('cac-1000', am)], times)).toHaveLength(1);
  });

  it('never offers to move a prescribed medicine', () => {
    const [clash] = findClashes([c('ciproxin-500', am), c('thyroxine-50', am)], times);
    expect(clash.kind).toBe('gap');
    expect(clash.move).toBeUndefined();
  });

  it('warns about blood thinners whichever is listed first', () => {
    expect(findClashes([c('flagyl-400', am), c('warfarin-5', am)], times)).toHaveLength(1);
    expect(findClashes([c('warfarin-5', am), c('brufen-400', am, true)], times)[0].kind).toBe('ask');
    expect(findClashes([c('panadol-500', am), c('risek-20', am)], times)).toEqual([]);
  });
});

it('dateKey uses the local day', () => expect(dateKey(new Date(2026, 11, 26, 0, 5))).toBe('2026-12-26'));

describe('orders kept aside', () => {
  it('count as bought until they expire, also when the brand was swapped', () => {
    const patient = {
      name: '',
      phone: '03001234567',
      prescriptions: [],
      doses: {},
      meds: [entry({ id: 'a', medId: 'norvasc-5', have: 0 }), entry({ id: 'b', have: 2 })],
    };
    const hold = {
      id: 'h',
      code: '1234',
      storeId: 's4',
      name: '',
      phone: '03001234567',
      items: [{ medId: 'sofvasc-5', units: 10, insteadOf: 'norvasc-5' }],
      createdAt: 0,
      expiresAt: 100,
      status: 'held' as const,
      fromPrescription: true,
    };
    expect(withHolds(patient, [hold], 50).map((m) => m.have)).toEqual([10, 2]);
    expect(withHolds(patient, [hold], 150).map((m) => m.have)).toEqual([0, 2]);
    expect(withHolds(patient, [{ ...hold, phone: '03009999999' }], 50).map((m) => m.have)).toEqual([0, 2]);
  });
});
