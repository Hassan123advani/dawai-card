import { z } from 'zod';
import { MEDICINES } from '../src/data/medicines.js';
import { STORES } from '../src/data/stores.js';
import type { Action, Stamp } from '../src/lib/actions.js';

/** Everything that may come in. Unknown fields, unknown medicines and absurd numbers are refused, not cleaned up. */

const text = (max: number) => z.string().max(max);
const id = z.string().regex(/^[A-Za-z0-9-]{4,80}$/);
const storeId = z.enum(STORES.map((s) => s.id) as [string, ...string[]]);
const medId = z.enum(MEDICINES.map((m) => m.id) as [string, ...string[]]);
const units = z.int().min(1).max(5000);
const rupees = z.int().min(0).max(1_000_000);
const portion = z.number().min(0).max(4);
const howTo = z
  .strictObject({
    dose: z.strictObject({ morning: portion, noon: portion, evening: portion, night: portion }),
    food: z.enum(['before', 'after', 'any']),
    days: z.int().min(1).max(365).nullable(),
  })
  .optional();

const action = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('sale'),
    input: z.strictObject({
      storeId,
      lines: z.array(z.strictObject({ medId, units, howTo })).min(1).max(40),
      discount: rupees,
      payment: z.enum(['cash', 'card', 'wallet']),
      cashGiven: rupees.nullable(),
      phone: text(20),
      customerName: text(40),
      holdId: id.nullable(),
    }),
  }),
  z.strictObject({ type: z.literal('cancelSale'), saleId: id, reason: text(60) }),
  z.strictObject({
    type: z.literal('hold'),
    input: z.strictObject({
      storeId,
      name: text(40),
      phone: text(20),
      items: z
        .array(z.strictObject({ medId, units, insteadOf: medId.optional(), howTo }))
        .min(1)
        .max(40),
      fromPrescription: z.boolean(),
    }),
  }),
  z.strictObject({ type: z.literal('cancelHold'), holdId: id }),
  z.strictObject({
    type: z.literal('restock'),
    input: z.strictObject({
      storeId,
      medId,
      batchNo: text(20),
      expiry: z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/),
      units: z.int().min(1).max(200_000),
      stripPrice: rupees,
    }),
  }),
  z.strictObject({ type: z.literal('writeOff'), storeId, medId, batchId: id, reason: text(60) }),
  z.strictObject({
    type: z.literal('count'),
    storeId,
    rows: z
      .array(z.strictObject({ medId, counted: z.int().min(0).max(200_000), seen: z.int().min(0).max(200_000), reason: text(60) }))
      .min(1)
      .max(100),
  }),
  z.strictObject({ type: z.literal('price'), storeId, medId, stripPrice: rupees, lowAt: z.int().min(0).max(5000) }),
  z.strictObject({ type: z.literal('forget'), customerId: id }),
  z.strictObject({ type: z.literal('undo'), storeId, changeId: id }),
  z.strictObject({ type: z.literal('reset') }),
]);

const stamp = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9]{12,32}$/),
  at: z.int().min(0),
  device: z.string().regex(/^[A-Z]{1,3}$/),
  offline: z.boolean().optional(),
});

/** 128 random bits. Whoever has it is in, so it is only ever sent in the body, never in an address. */
const room = z.string().regex(/^[A-Za-z0-9_-]{22}$/);

export const message = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('create') }),
  z.strictObject({ op: z.literal('join'), room }),
  z.strictObject({ op: z.literal('sync'), room, since: z.int().min(0), actions: z.array(z.strictObject({ action, stamp })).max(40) }),
  z.strictObject({ op: z.literal('end'), room }),
]);

export type Message = z.infer<typeof message>;

/** Fails to compile when an action is added to the app and forgotten here, or the other way round. */
type Incoming = Extract<Message, { op: 'sync' }>['actions'][number];
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export const inStep: Same<Incoming['action']['type'], Action['type']> & Same<keyof Incoming['stamp'], keyof Stamp> = true;
