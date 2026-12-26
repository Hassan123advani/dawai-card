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

/**
 * The store billed an order from this phone, so those tablets are now at home. If the bill is cancelled, they are not.
 * Works the same whether the store is this phone or another one. Returns true when tablets arrived.
 */
export function receiveOrders(): boolean {
  let arrived = false;
  const { patient, pharmacy } = getState();
  for (const o of patient.orders) {
    const bills = pharmacy.sales.filter((s) => s.holdId === o.id);
    const paid = bills.find((s) => s.status === 'paid');
    if (Boolean(paid) === o.received || !bills.length) continue;
    if (paid) arrived = true;
    const lines = (paid ?? bills[0]).lines;
    update('patient', (p) => {
      let next: PatientState = { ...p, orders: p.orders.map((x) => (x.id === o.id ? { ...x, received: Boolean(paid) } : x)) };
      for (const l of lines) {
        // A swapped brand belongs to the medicine with the same salt.
        const entry =
          next.meds.find((m) => m.medId === l.medId && !m.stopped) ??
          next.meds.find(
            (m) =>
              m.medId && !m.stopped && med(m.medId).generic === med(l.medId).generic && med(m.medId).strength === med(l.medId).strength,
          );
        if (entry) next = changeMed(next, entry.id, (m) => ({ ...m, have: Math.max(0, m.have + (paid ? l.units : -l.units)) }));
      }
      return next;
    });
  }
  return arrived;
}
