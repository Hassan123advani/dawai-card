import { med } from '../data/medicines';
import { uid } from './format';
import { firstSlot, type DoseEvent } from './schedule';
import { getState, undoable, update } from './state';
import type { DoseMap, Food, MedEntry, PatientState, Prescription } from './types';

/** Everything the patient's buttons do to saved data. */

const changeMed = (p: PatientState, id: string, fn: (m: MedEntry) => MedEntry): PatientState => ({
  ...p,
  meds: p.meds.map((m) => (m.id === id ? fn(m) : m)),
});

export function takeDoses(events: DoseEvent[], at = Date.now()) {
  update('patient', (p) => {
    let next = p;
    for (const e of events) {
      const entry = next.meds.find((m) => m.id === e.entry.id);
      if (!entry || next.doses[e.key]?.status === 'taken') continue;
      // Remember what really left the box, so Undo puts back exactly that.
      const used = Math.min(entry.have, e.units);
      next = changeMed(next, entry.id, (m) => ({ ...m, have: m.have - used }));
      next = { ...next, doses: { ...next.doses, [e.key]: { status: 'taken', at, units: used } } };
    }
    return next;
  });
}

export function skipDose(e: DoseEvent, at = Date.now()) {
  update('patient', (p) => ({ ...p, doses: { ...p.doses, [e.key]: { status: 'skipped', at, units: 0 } } }));
}

export function undoDoses(keys: { key: string; entryId: string }[]) {
  update('patient', (p) => {
    let next = p;
    for (const { key, entryId } of keys) {
      const record = next.doses[key];
      if (!record) continue;
      const { [key]: _gone, ...doses } = next.doses;
      next = changeMed({ ...next, doses }, entryId, (m) => ({ ...m, have: m.have + record.units }));
    }
    return next;
  });
}

export interface NewMed {
  medId: string | null;
  name: string;
  strength: string;
  dose: DoseMap;
  food: Food;
  asNeeded: boolean;
  days: number | null;
  have: number;
}

export function saveMeds(list: NewMed[], rx: Omit<Prescription, 'id' | 'createdAt'> | null): MedEntry[] {
  const now = Date.now();
  const rxId = rx ? uid('rx-') : null;
  const times = getState().settings.slotTimes;
  const entries = list.map((m): MedEntry => ({
    ...m,
    ...firstSlot(m.dose, times, now),
    id: uid('m-'),
    rxId,
    stopped: false,
    createdAt: now,
  }));
  update('patient', (p) => ({
    ...p,
    prescriptions: rx && rxId ? [{ ...rx, id: rxId, createdAt: now }, ...p.prescriptions] : p.prescriptions,
    meds: [...p.meds, ...entries],
  }));
  return entries;
}

export const editMed = (id: string, patch: Partial<MedEntry>) => update('patient', (p) => changeMed(p, id, (m) => ({ ...m, ...patch })));

/** Removes a medicine with its history. Returns a function that brings everything back. */
export const removeMed = (id: string) =>
  undoable('patient', (p) => ({
    ...p,
    meds: p.meds.filter((m) => m.id !== id),
    doses: Object.fromEntries(Object.entries(p.doses).filter(([k]) => !k.startsWith(`${id}|`))),
  }));

/** The store billed the order this phone placed, so those tablets are now at home. Negative units take them back. */
export function receiveTablets(items: { medId: string; units: number }[]) {
  update('patient', (p) => {
    let next = p;
    for (const i of items) {
      // A swapped brand belongs to the medicine with the same salt.
      const entry =
        next.meds.find((m) => m.medId === i.medId && !m.stopped) ??
        next.meds.find(
          (m) => m.medId && !m.stopped && med(m.medId).generic === med(i.medId).generic && med(m.medId).strength === med(i.medId).strength,
        );
      if (entry) next = changeMed(next, entry.id, (m) => ({ ...m, have: Math.max(0, m.have + i.units) }));
    }
    return next;
  });
}
