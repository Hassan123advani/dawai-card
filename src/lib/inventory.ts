import { med, medName } from '../data/medicines';
import { store } from '../data/stores';
import { daysToExpiry, monthLabel } from './dates';
import { cleanPhone, inStrips, uid } from './format';
import type {
  AuditEntry,
  Batch,
  Customer,
  Hold,
  HoldItem,
  Lang,
  MedEntry,
  PatientState,
  PharmacyState,
  Sale,
  SaleLine,
  StockItem,
} from './types';

/**
 * Every rule about stock and bills lives here, as plain functions:
 * give them the current state, get the next state back. No screen changes stock on its own.
 */

/** Something the person must fix. Says it in both languages, because it is shown as it is. */
export class StockError extends Error {
  constructor(
    en: string,
    private ru: string,
  ) {
    super(en);
  }
  say(lang: Lang) {
    return lang === 'ru' ? this.ru : this.message;
  }
}

interface Ctx {
  now: number;
  online: boolean;
}

/* ---------- Reading ---------- */

export const isExpired = (b: Batch, now = Date.now()) => daysToExpiry(b.expiry, now) < 0;

export const byExpiry = (a: Batch, b: Batch) => a.expiry.localeCompare(b.expiry);

export const sellable = (item: StockItem | undefined, now = Date.now()) =>
  item ? item.batches.reduce((s, b) => s + (isExpired(b, now) ? 0 : b.units), 0) : 0;

export const stockItem = (s: PharmacyState, storeId: string, medId: string) => s.stock[storeId]?.find((i) => i.medId === medId);

export const holdActive = (h: Hold, now: number) => h.status === 'held' && h.expiresAt > now;

export const heldUnits = (s: Pick<PharmacyState, 'holds'>, storeId: string, medId: string, now: number, exceptHold?: string | null) =>
  s.holds
    .filter((h) => h.storeId === storeId && h.id !== exceptHold && holdActive(h, now))
    .reduce((n, h) => n + h.items.filter((i) => i.medId === medId).reduce((k, i) => k + i.units, 0), 0);

/** Tablets that can be sold right now: not expired, not kept aside for someone. */
export const available = (s: PharmacyState, storeId: string, medId: string, now: number, exceptHold?: string | null) =>
  Math.max(0, sellable(stockItem(s, storeId, medId), now) - heldUnits(s, storeId, medId, now, exceptHold));

export const priceEach = (medId: string, stripPrice: number) => stripPrice / med(medId).strip;

export const lineTotal = (medId: string, stripPrice: number, units: number) => Math.round(priceEach(medId, stripPrice) * units);

/** Some medicines are only sold in whole strips, so 10 tablets of a 6-tablet strip means buying 12. */
export const buyable = (medId: string, units: number) => {
  const m = med(medId);
  return m.loose ? Math.ceil(units) : Math.ceil(units / m.strip) * m.strip;
};

export interface ItemHealth {
  item: StockItem;
  sellable: number;
  expired: Batch[];
  soon: Batch[];
  low: boolean;
  out: boolean;
}

export function health(item: StockItem, now: number): ItemHealth {
  const good = sellable(item, now);
  return {
    item,
    sellable: good,
    expired: item.batches.filter((b) => b.units > 0 && isExpired(b, now)),
    soon: item.batches.filter((b) => b.units > 0 && !isExpired(b, now) && daysToExpiry(b.expiry, now) <= 90),
    low: good > 0 && good <= item.lowAt,
    out: good === 0,
  };
}

export const customerSales = (s: PharmacyState, customerId: string) =>
  s.sales.filter((x) => x.customerId === customerId && x.status === 'paid').sort((a, b) => b.at - a.at);

export const findCustomer = (s: PharmacyState, storeId: string, phone: string) =>
  s.customers.find((c) => c.storeId === storeId && c.phone === cleanPhone(phone));

/* ---------- Sending to patients ---------- */

/**
 * Copies what patients may see: sellable tablets and price. Batches, shelves and customers stay private.
 * Holds are not taken off here. They are taken off when a patient looks, so an expired hold frees itself.
 */
export function publish(s: PharmacyState, storeId: string, now: number): PharmacyState {
  const items = Object.fromEntries((s.stock[storeId] ?? []).map((i) => [i.medId, { units: sellable(i, now), stripPrice: i.stripPrice }]));
  return { ...s, published: { ...s.published, [storeId]: { at: now, items } } };
}

/** Online: patients see the change at once. Offline: it waits in line and nothing is lost. */
function commit(s: PharmacyState, storeId: string, text: string, { now, online }: Ctx): PharmacyState {
  if (online) return publish(s, storeId, now);
  return { ...s, queue: [...s.queue, { id: uid('q-'), storeId, at: now, text }] };
}

export function flushQueue(s: PharmacyState, now: number): PharmacyState {
  if (!s.queue.length) return s;
  const stores = [...new Set(s.queue.map((q) => q.storeId))];
  const next = stores.reduce((acc, id) => publish(acc, id, now), s);
  return { ...next, queue: [], sales: next.sales.map((x) => (x.synced ? x : { ...x, synced: true })) };
}

/* ---------- Changing ---------- */

const note = (e: Omit<AuditEntry, 'id' | 'sample'>): AuditEntry => ({ ...e, id: uid('a-'), sample: false });

const withItem = (s: PharmacyState, storeId: string, medId: string, fn: (i: StockItem) => StockItem): PharmacyState => ({
  ...s,
  stock: { ...s.stock, [storeId]: s.stock[storeId].map((i) => (i.medId === medId ? fn(i) : i)) },
});

/** First expiry, first out. Expired batches are never touched. */
export function takeOldestFirst(batches: Batch[], units: number, now: number): { batches: Batch[]; used: SaleLine['batches'] } {
  let need = units;
  const used: SaleLine['batches'] = [];
  const next = [...batches].sort(byExpiry).map((b) => {
    if (need <= 0 || b.units <= 0 || isExpired(b, now)) return b;
    const n = Math.min(need, b.units);
    need -= n;
    used.push({ batchId: b.id, no: b.no, units: n });
    return { ...b, units: b.units - n };
  });
  if (need > 0) throw new StockError('Not enough stock', 'Itna stock nahi hai');
  return { batches: next, used };
}

export interface SaleInput {
  storeId: string;
  lines: { medId: string; units: number; howTo?: SaleLine['howTo'] }[];
  discount: number;
  payment: Sale['payment'];
  cashGiven: number | null;
  phone: string;
  customerName: string;
  holdId: string | null;
}

export function completeSale(s: PharmacyState, input: SaleInput, ctx: Ctx): { state: PharmacyState; sale: Sale } {
  const { storeId } = input;
  if (!input.lines.length) throw new StockError('The bill is empty', 'Bill khali hai');
  let next = s;

  const lines: SaleLine[] = input.lines.map((l) => {
    const m = med(l.medId);
    if (!(l.units > 0) || !Number.isInteger(l.units))
      throw new StockError(`Check the quantity of ${medName(m)}`, `${medName(m)} ki tadaad check karein`);
    if (!m.loose && l.units % m.strip)
      throw new StockError(`${medName(m)} is sold in full strips only`, `${medName(m)} sirf poore pattay mein bikti hai`);
    const free = available(next, storeId, l.medId, ctx.now, input.holdId);
    if (l.units > free)
      throw new StockError(
        `Only ${inStrips(free, m, 'en')} of ${medName(m)} left to sell`,
        `${medName(m)} sirf ${inStrips(free, m, 'ru')} baqi hai`,
      );
    const item = stockItem(next, storeId, l.medId)!;
    const taken = takeOldestFirst(item.batches, l.units, ctx.now);
    next = withItem(next, storeId, l.medId, (i) => ({ ...i, batches: taken.batches }));
    return {
      medId: l.medId,
      units: l.units,
      unitPrice: priceEach(l.medId, item.stripPrice),
      total: lineTotal(l.medId, item.stripPrice, l.units),
      batches: taken.used,
      howTo: l.howTo,
    };
  });

  const subtotal = lines.reduce((n, l) => n + l.total, 0);
  const discount = Math.min(Math.max(0, Math.round(input.discount)), subtotal);
  const total = subtotal - discount;
  if (input.payment === 'cash' && input.cashGiven !== null && input.cashGiven < total)
    throw new StockError('Cash received is less than the total', 'Cash total se kam hai');

  let customerId: string | null = null;
  const phone = cleanPhone(input.phone);
  if (phone) {
    const known = findCustomer(next, storeId, phone);
    if (known) {
      customerId = known.id;
      if (input.customerName.trim() && !known.name)
        next = { ...next, customers: next.customers.map((c) => (c.id === known.id ? { ...c, name: input.customerName.trim() } : c)) };
    } else {
      const c: Customer = { id: uid('c-'), storeId, phone, name: input.customerName.trim(), createdAt: ctx.now, sample: false };
      customerId = c.id;
      next = { ...next, customers: [...next.customers, c] };
    }
  }

  const count = (next.billCounter[storeId] ?? 0) + 1;
  const sale: Sale = {
    id: uid('b-'),
    no: `${store(storeId).billPrefix}-${String(count).padStart(5, '0')}`,
    storeId,
    at: ctx.now,
    lines,
    subtotal,
    discount,
    total,
    payment: input.payment,
    cashGiven: input.payment === 'cash' ? input.cashGiven : null,
    customerId,
    holdId: input.holdId,
    status: 'paid',
    synced: ctx.online,
    sample: false,
  };
  next = {
    ...next,
    billCounter: { ...next.billCounter, [storeId]: count },
    sales: [sale, ...next.sales],
    holds: next.holds.map((h) => (h.id === input.holdId ? { ...h, status: 'collected' as const } : h)),
    audit: [
      ...lines.map((l) => note({ storeId, at: ctx.now, kind: 'sale', text: `Bill ${sale.no}`, medId: l.medId, change: -l.units })),
      ...next.audit,
    ],
  };
  return { state: commit(next, storeId, `Bill ${sale.no}`, ctx), sale };
}

/** Cancels a bill and puts the tablets back in the batches they came from. The bill stays on record. */
export function cancelSale(s: PharmacyState, saleId: string, reason: string, ctx: Ctx): PharmacyState {
  const sale = s.sales.find((x) => x.id === saleId);
  if (!sale || sale.status === 'cancelled') throw new StockError('This bill is already cancelled', 'Yeh bill pehle hi cancel ho chuka hai');
  let next = s;
  for (const l of sale.lines) {
    next = withItem(next, sale.storeId, l.medId, (i) => {
      const batches = i.batches.map((b) => {
        const back = l.batches.filter((x) => x.batchId === b.id).reduce((n, x) => n + x.units, 0);
        return back ? { ...b, units: b.units + back } : b;
      });
      return { ...i, batches };
    });
  }
  next = {
    ...next,
    sales: next.sales.map((x) => (x.id === saleId ? { ...x, status: 'cancelled' as const, cancelReason: reason, synced: ctx.online } : x)),
    audit: [
      ...sale.lines.map((l) =>
        note({
          storeId: sale.storeId,
          at: ctx.now,
          kind: 'cancel',
          text: `Bill ${sale.no} cancelled`,
          medId: l.medId,
          change: l.units,
          reason,
        }),
      ),
      ...next.audit,
    ],
  };
  return commit(next, sale.storeId, `Bill ${sale.no} cancelled`, ctx);
}

export interface RestockInput {
  storeId: string;
  medId: string;
  batchNo: string;
  expiry: string;
  units: number;
  stripPrice: number;
}

export function restock(s: PharmacyState, r: RestockInput, ctx: Ctx): PharmacyState {
  const m = med(r.medId);
  if (!(r.units > 0) || !Number.isInteger(r.units)) throw new StockError('Enter how many strips came in', 'Likhein kitne pattay aaye');
  if (!r.batchNo.trim()) throw new StockError('Enter the batch number printed on the box', 'Dabbay par likha batch number likhein');
  if (!/^\d{4}-\d{2}$/.test(r.expiry) || daysToExpiry(r.expiry, ctx.now) < 0)
    throw new StockError(
      'This batch has already expired. Check the date on the box',
      'Yeh batch expire ho chuka hai. Dabbay par tareekh check karein',
    );
  if (!(r.stripPrice > 0)) throw new StockError('Enter the price of one strip', 'Ek pattay ki qeemat likhein');

  const no = r.batchNo.trim().toUpperCase();
  const old = stockItem(s, r.storeId, r.medId);
  const batch: Batch = { id: uid('bt-'), no, expiry: r.expiry, units: r.units };
  let next = s;
  if (!old) {
    const item: StockItem = { medId: r.medId, stripPrice: r.stripPrice, lowAt: m.strip * 3, shelf: 'New', batches: [batch] };
    next = { ...s, stock: { ...s.stock, [r.storeId]: [...(s.stock[r.storeId] ?? []), item] } };
  } else {
    next = withItem(s, r.storeId, r.medId, (i) => {
      const same = i.batches.find((b) => b.no === no && b.expiry === r.expiry);
      const batches = same ? i.batches.map((b) => (b === same ? { ...b, units: b.units + r.units } : b)) : [...i.batches, batch];
      return { ...i, stripPrice: r.stripPrice, batches: batches.sort(byExpiry) };
    });
  }
  const audit = [
    note({
      storeId: r.storeId,
      at: ctx.now,
      kind: 'restock',
      text: `Batch ${no}, expires ${monthLabel(r.expiry)}`,
      medId: r.medId,
      change: r.units,
    }),
  ];
  if (old && old.stripPrice !== r.stripPrice)
    audit.push(
      note({
        storeId: r.storeId,
        at: ctx.now,
        kind: 'price',
        text: `Strip price Rs ${old.stripPrice} to Rs ${r.stripPrice}`,
        medId: r.medId,
      }),
    );
  return commit({ ...next, audit: [...audit, ...next.audit] }, r.storeId, `Restock ${medName(m)}`, ctx);
}

/** Throws away one batch (expired, broken). It leaves a record, never a silent change. */
export function writeOff(s: PharmacyState, storeId: string, medId: string, batchId: string, reason: string, ctx: Ctx): PharmacyState {
  const batch = stockItem(s, storeId, medId)?.batches.find((b) => b.id === batchId);
  if (!batch || !batch.units) throw new StockError('This batch is already empty', 'Yeh batch pehle hi khali hai');
  const next = withItem(s, storeId, medId, (i) => ({ ...i, batches: i.batches.filter((b) => b.id !== batchId) }));
  const entry = note({ storeId, at: ctx.now, kind: 'writeoff', text: `Batch ${batch.no} removed`, medId, change: -batch.units, reason });
  return commit({ ...next, audit: [entry, ...next.audit] }, storeId, `Removed batch ${batch.no}`, ctx);
}

/** Month-end count: the shelf is the truth, the difference is recorded with a reason. */
export function saveCount(
  s: PharmacyState,
  storeId: string,
  rows: { medId: string; counted: number; reason: string }[],
  ctx: Ctx,
): PharmacyState {
  let next = s;
  const audit: AuditEntry[] = [];
  for (const r of rows) {
    const item = stockItem(next, storeId, r.medId);
    if (!item) continue;
    if (!Number.isInteger(r.counted) || r.counted < 0)
      throw new StockError(`Check the count for ${medName(med(r.medId))}`, `${medName(med(r.medId))} ki ginti check karein`);
    const system = sellable(item, ctx.now);
    const diff = r.counted - system;
    if (diff && !r.reason.trim())
      throw new StockError(`Choose a reason for ${medName(med(r.medId))}`, `${medName(med(r.medId))} ke farq ki wajah chunein`);
    if (diff < 0) next = withItem(next, storeId, r.medId, (i) => ({ ...i, batches: takeOldestFirst(i.batches, -diff, ctx.now).batches }));
    if (diff > 0) {
      const newest = [...item.batches]
        .filter((b) => !isExpired(b, ctx.now))
        .sort(byExpiry)
        .pop();
      if (!newest)
        throw new StockError(
          `Add ${medName(med(r.medId))} through Restock, so its expiry date is known`,
          `${medName(med(r.medId))} ko naye stock se add karein, taake expiry maloom ho`,
        );
      next = withItem(next, storeId, r.medId, (i) => ({
        ...i,
        batches: i.batches.map((b) => (b.id === newest.id ? { ...b, units: b.units + diff } : b)),
      }));
    }
    if (diff)
      audit.push(
        note({
          storeId,
          at: ctx.now,
          kind: 'count',
          text: `Counted ${r.counted}, system had ${system}`,
          medId: r.medId,
          change: diff,
          reason: r.reason,
        }),
      );
  }
  if (!audit.length) audit.push(note({ storeId, at: ctx.now, kind: 'count', text: `${rows.length} medicines counted, all matched` }));
  return commit({ ...next, audit: [...audit, ...next.audit] }, storeId, 'Stock count', ctx);
}

export function changePrice(s: PharmacyState, storeId: string, medId: string, stripPrice: number, lowAt: number, ctx: Ctx): PharmacyState {
  const item = stockItem(s, storeId, medId);
  if (!item) throw new StockError('This medicine is not in stock', 'Yeh dawai stock mein nahi hai');
  if (!(stripPrice > 0)) throw new StockError('Enter the price of one strip', 'Ek pattay ki qeemat likhein');
  if (!Number.isInteger(lowAt) || lowAt < 0)
    throw new StockError('Enter a whole number for the low-stock warning', 'Kam stock ki warning ke liye poora number likhein');
  const next = withItem(s, storeId, medId, (i) => ({ ...i, stripPrice, lowAt }));
  if (item.stripPrice === stripPrice) return next;
  const entry = note({ storeId, at: ctx.now, kind: 'price', text: `Strip price Rs ${item.stripPrice} to Rs ${stripPrice}`, medId });
  return commit({ ...next, audit: [entry, ...next.audit] }, storeId, `Price of ${medName(med(medId))}`, ctx);
}

/**
 * Takes the last change back. The record keeps both the change and the undo,
 * and patients are told the corrected stock.
 */
export function undoChange(before: PharmacyState, after: PharmacyState, storeId: string, ctx: Ctx): PharmacyState {
  const added = after.audit.slice(0, after.audit.length - before.audit.length);
  const undone = added.map((a) =>
    note({ ...a, at: ctx.now, kind: 'undo', text: `Taken back: ${a.text}`, change: a.change === undefined ? undefined : -a.change }),
  );
  return commit({ ...before, queue: after.queue, audit: [...undone, ...after.audit] }, storeId, 'Undo', ctx);
}

/* ---------- Holds: the patient keeps medicines aside, the store bills them ---------- */

export const HOLD_HOURS = 2;

export function createHold(
  s: PharmacyState,
  h: { storeId: string; name: string; phone: string; items: HoldItem[]; fromPrescription: boolean },
  now: number,
): { state: PharmacyState; hold: Hold } {
  for (const i of h.items) {
    if (i.units > available(s, h.storeId, i.medId, now))
      throw new StockError(
        `${medName(med(i.medId))} was just sold. Choose another store`,
        `${medName(med(i.medId))} abhi bik gayi. Doosra store chunein`,
      );
  }
  const taken = new Set(s.holds.filter((x) => holdActive(x, now)).map((x) => x.code));
  let code = '';
  do code = String(1000 + Math.floor(Math.random() * 9000));
  while (taken.has(code));
  const hold: Hold = {
    ...h,
    id: uid('h-'),
    code,
    phone: cleanPhone(h.phone),
    createdAt: now,
    expiresAt: now + HOLD_HOURS * 3_600_000,
    status: 'held',
  };
  const entry = note({ storeId: h.storeId, at: now, kind: 'hold', text: `Order ${code} kept aside for ${HOLD_HOURS} hours` });
  return { state: { ...s, holds: [hold, ...s.holds], audit: [entry, ...s.audit] }, hold };
}

export function cancelHold(s: PharmacyState, holdId: string, now: number): PharmacyState {
  const hold = s.holds.find((h) => h.id === holdId);
  if (!hold || hold.status !== 'held') return s;
  return {
    ...s,
    holds: s.holds.map((h) => (h.id === holdId ? { ...h, status: 'cancelled' as const } : h)),
    audit: [note({ storeId: hold.storeId, at: now, kind: 'hold', text: `Order ${hold.code} cancelled` }), ...s.audit],
  };
}

/**
 * Medicines as if everything kept aside at a store were already at home.
 * Without this the app would tell people to buy the same tablets twice.
 */
export function withHolds(p: Pick<PatientState, 'phone' | 'meds'>, holds: Hold[], now: number): MedEntry[] {
  if (!p.phone) return p.meds;
  const mine = holds.filter((h) => h.phone === p.phone && holdActive(h, now)).flatMap((h) => h.items);
  return p.meds.map((m) => {
    const kept = mine.filter((i) => (i.insteadOf ?? i.medId) === m.medId).reduce((n, i) => n + i.units, 0);
    return kept ? { ...m, have: m.have + kept } : m;
  });
}

/** Forgets a customer's name and number. Their old bills stay, without the person attached. */
export function forgetCustomer(s: PharmacyState, customerId: string, now: number): PharmacyState {
  const c = s.customers.find((x) => x.id === customerId);
  if (!c) return s;
  return {
    ...s,
    customers: s.customers.filter((x) => x.id !== customerId),
    sales: s.sales.map((x) => (x.customerId === customerId ? { ...x, customerId: null } : x)),
    audit: [note({ storeId: c.storeId, at: now, kind: 'customer', text: 'Customer details deleted on request' }), ...s.audit],
  };
}
