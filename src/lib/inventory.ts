import { med, medName } from '../data/medicines.js';
import { store } from '../data/stores.js';
import { daysToExpiry, monthLabel } from './dates.js';
import { cleanPhone, inStrips } from './format.js';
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

/** What every change needs to know. The same change with the same id gives the same result on a phone and on the server. */
export interface Ctx {
  now: number;
  /** Can patients be told right away? */
  online: boolean;
  /** Names everything this change creates (bill, batch, record). */
  id: string;
  /** Letter of this phone in a shared practice. Part of the bill number, so two counters never print the same one. */
  device?: string;
  /** The customer already left with the medicine while the phone was offline. The bill is recorded in any case. */
  settled?: boolean;
}

const namer = (ctx: Ctx) => {
  let n = 0;
  return (prefix: string) => `${prefix}${ctx.id}-${n++}`;
};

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
function commit(s: PharmacyState, storeId: string, text: string, ctx: Ctx): PharmacyState {
  if (ctx.online) return publish(s, storeId, ctx.now);
  return { ...s, queue: [...s.queue, { id: `q-${ctx.id}`, storeId, at: ctx.now, text }] };
}

export function flushQueue(s: PharmacyState, now: number): PharmacyState {
  if (!s.queue.length) return s;
  const stores = [...new Set(s.queue.map((q) => q.storeId))];
  const next = stores.reduce((acc, id) => publish(acc, id, now), s);
  return { ...next, queue: [], sales: next.sales.map((x) => (x.synced ? x : { ...x, synced: true })) };
}

/* ---------- Changing ---------- */

type Name = ReturnType<typeof namer>;

const note = (name: Name, e: Omit<AuditEntry, 'id' | 'sample'>): AuditEntry => ({ ...e, id: name('a-'), sample: false });

const withItem = (s: PharmacyState, storeId: string, medId: string, fn: (i: StockItem) => StockItem): PharmacyState => ({
  ...s,
  stock: { ...s.stock, [storeId]: (s.stock[storeId] ?? []).map((i) => (i.medId === medId ? fn(i) : i)) },
});

/** Keeps what the shelf looked like before this change, so exactly this change can be taken back. */
const remember = (before: PharmacyState, after: PharmacyState, storeId: string, ctx: Ctx): PharmacyState => ({
  ...after,
  lastChange: {
    ...after.lastChange,
    [storeId]: { id: ctx.id, stock: before.stock[storeId] ?? [], holds: before.holds.filter((h) => h.storeId === storeId) },
  },
});

/** After a bill or an order, an earlier change can no longer be taken back: it would erase what came after it. */
const settle = (s: PharmacyState, storeId: string): PharmacyState => {
  if (!s.lastChange?.[storeId]) return s;
  const { [storeId]: _done, ...rest } = s.lastChange;
  return { ...s, lastChange: rest };
};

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
  const name = namer(ctx);
  if (!input.lines.length) throw new StockError('The bill is empty', 'Bill khali hai');
  const hold = input.holdId ? s.holds.find((h) => h.id === input.holdId) : undefined;
  if (hold && hold.status !== 'held' && !ctx.settled)
    throw new StockError(
      `Order ${hold.code} was already billed or cancelled`,
      `Order ${hold.code} ka bill ban chuka hai ya cancel ho gaya`,
    );

  const id = name('b-');
  const counter = storeId + (ctx.device ?? '');
  const count = (s.billCounter[counter] ?? 0) + 1;
  const prefix = store(storeId).billPrefix;
  const no = ctx.device ? `${prefix}-${ctx.device}${String(count).padStart(4, '0')}` : `${prefix}-${String(count).padStart(5, '0')}`;

  let next = s;
  const short: { medId: string; units: number }[] = [];
  const lines: SaleLine[] = input.lines.map((l) => {
    const m = med(l.medId);
    if (!(l.units > 0) || !Number.isInteger(l.units))
      throw new StockError(`Check the quantity of ${medName(m)}`, `${medName(m)} ki tadaad check karein`);
    if (!m.loose && l.units % m.strip)
      throw new StockError(`${medName(m)} is sold in full strips only`, `${medName(m)} sirf poore pattay mein bikti hai`);
    const free = available(next, storeId, l.medId, ctx.now, input.holdId);
    if (l.units > free && !ctx.settled)
      throw new StockError(
        `Only ${inStrips(free, m, 'en')} of ${medName(m)} left to sell`,
        `${medName(m)} sirf ${inStrips(free, m, 'ru')} baqi hai`,
      );
    const item = stockItem(next, storeId, l.medId);
    if (!item) throw new StockError(`${medName(m)} is not in this store`, `${medName(m)} is store mein nahi hai`);
    // An offline bill is a fact. If another counter sold the last strip meanwhile, take what is there and write down the gap.
    const take = Math.min(l.units, sellable(item, ctx.now));
    if (take < l.units) short.push({ medId: l.medId, units: l.units - take });
    const taken = takeOldestFirst(item.batches, take, ctx.now);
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
  if (input.payment === 'cash' && input.cashGiven !== null && input.cashGiven < total && !ctx.settled)
    throw new StockError('Cash received is less than the total', 'Cash total se kam hai');

  let customerId: string | null = null;
  const phone = cleanPhone(input.phone);
  if (phone) {
    const known = findCustomer(next, storeId, phone);
    if (known) {
      customerId = known.id;
      if (input.customerName.trim() && !known.name)
        next = {
          ...next,
          customers: next.customers.map((c) => (c.id === known.id ? { ...c, name: input.customerName.trim() } : c)),
        };
    } else {
      const c: Customer = { id: name('c-'), storeId, phone, name: input.customerName.trim(), createdAt: ctx.now, sample: false };
      customerId = c.id;
      next = { ...next, customers: [...next.customers, c] };
    }
  }

  const sale: Sale = {
    id,
    no,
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
  const record = lines.map((l) =>
    note(name, {
      storeId,
      at: ctx.now,
      kind: 'sale',
      text: `Bill ${no}`,
      medId: l.medId,
      change: -l.batches.reduce((n, b) => n + b.units, 0),
    }),
  );
  const gaps = short.map((g) =>
    note(name, {
      storeId,
      at: ctx.now,
      kind: 'count',
      text: `Bill ${no} sold ${g.units} more than the system had. Count the shelf`,
      medId: g.medId,
      reason: 'Sold offline',
    }),
  );
  next = {
    ...next,
    billCounter: { ...next.billCounter, [counter]: count },
    sales: [sale, ...next.sales],
    holds: next.holds.map((h) => (h.id === input.holdId ? { ...h, status: 'collected' as const } : h)),
    audit: [...gaps, ...record, ...next.audit],
  };
  return { state: commit(settle(next, storeId), storeId, `Bill ${no}`, ctx), sale };
}

/** Cancels a bill and puts the tablets back in the batches they came from. The bill stays on record. */
export function cancelSale(s: PharmacyState, saleId: string, reason: string, ctx: Ctx): PharmacyState {
  const name = namer(ctx);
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
  const record = sale.lines.map((l) =>
    note(name, {
      storeId: sale.storeId,
      at: ctx.now,
      kind: 'cancel',
      text: `Bill ${sale.no} cancelled`,
      medId: l.medId,
      change: l.batches.reduce((n, b) => n + b.units, 0),
      reason,
    }),
  );
  next = {
    ...next,
    sales: next.sales.map((x) => (x.id === saleId ? { ...x, status: 'cancelled' as const, cancelReason: reason, synced: ctx.online } : x)),
    audit: [...record, ...next.audit],
  };
  return commit(settle(next, sale.storeId), sale.storeId, `Bill ${sale.no} cancelled`, ctx);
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
  const name = namer(ctx);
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
  const batch: Batch = { id: name('bt-'), no, expiry: r.expiry, units: r.units };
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
    note(name, {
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
      note(name, {
        storeId: r.storeId,
        at: ctx.now,
        kind: 'price',
        text: `Strip price Rs ${old.stripPrice} to Rs ${r.stripPrice}`,
        medId: r.medId,
      }),
    );
  return commit(remember(s, { ...next, audit: [...audit, ...next.audit] }, r.storeId, ctx), r.storeId, `Restock ${medName(m)}`, ctx);
}

/** Throws away one batch (expired, broken). It leaves a record, never a silent change. */
export function writeOff(s: PharmacyState, storeId: string, medId: string, batchId: string, reason: string, ctx: Ctx): PharmacyState {
  const batch = stockItem(s, storeId, medId)?.batches.find((b) => b.id === batchId);
  if (!batch || !batch.units) throw new StockError('This batch is already empty', 'Yeh batch pehle hi khali hai');
  const next = withItem(s, storeId, medId, (i) => ({ ...i, batches: i.batches.filter((b) => b.id !== batchId) }));
  const entry = note(namer(ctx), {
    storeId,
    at: ctx.now,
    kind: 'writeoff',
    text: `Batch ${batch.no} removed`,
    medId,
    change: -batch.units,
    reason,
  });
  return commit(remember(s, { ...next, audit: [entry, ...next.audit] }, storeId, ctx), storeId, `Removed batch ${batch.no}`, ctx);
}

export interface CountRow {
  medId: string;
  counted: number;
  /** What the screen showed while counting. Sales made on another counter meanwhile are then not undone by the count. */
  seen: number;
  reason: string;
}

/** Month-end count: the shelf is the truth, the difference is recorded with a reason. */
export function saveCount(s: PharmacyState, storeId: string, rows: CountRow[], ctx: Ctx): PharmacyState {
  const name = namer(ctx);
  let next = s;
  const audit: AuditEntry[] = [];
  for (const r of rows) {
    const item = stockItem(next, storeId, r.medId);
    if (!item) continue;
    const label = medName(med(r.medId));
    if (!Number.isInteger(r.counted) || r.counted < 0)
      throw new StockError(`Check the count for ${label}`, `${label} ki ginti check karein`);
    const diff = r.counted - r.seen;
    if (!diff) continue;
    if (!r.reason.trim()) throw new StockError(`Choose a reason for ${label}`, `${label} ke farq ki wajah chunein`);
    const less = Math.min(-diff, sellable(item, ctx.now));
    if (diff < 0) next = withItem(next, storeId, r.medId, (i) => ({ ...i, batches: takeOldestFirst(i.batches, less, ctx.now).batches }));
    else {
      const newest = [...item.batches]
        .filter((b) => !isExpired(b, ctx.now))
        .sort(byExpiry)
        .pop();
      if (!newest)
        throw new StockError(
          `Add ${label} through Restock, so its expiry date is known`,
          `${label} ko naye stock se add karein, taake expiry maloom ho`,
        );
      next = withItem(next, storeId, r.medId, (i) => ({
        ...i,
        batches: i.batches.map((b) => (b.id === newest.id ? { ...b, units: b.units + diff } : b)),
      }));
    }
    audit.push(
      note(name, {
        storeId,
        at: ctx.now,
        kind: 'count',
        text: `Counted ${r.counted}, system had ${r.seen}`,
        medId: r.medId,
        change: diff < 0 ? -less : diff,
        reason: r.reason,
      }),
    );
  }
  if (!audit.length) audit.push(note(name, { storeId, at: ctx.now, kind: 'count', text: `${rows.length} medicines counted, all matched` }));
  return commit(remember(s, { ...next, audit: [...audit, ...next.audit] }, storeId, ctx), storeId, 'Stock count', ctx);
}

export function changePrice(s: PharmacyState, storeId: string, medId: string, stripPrice: number, lowAt: number, ctx: Ctx): PharmacyState {
  const item = stockItem(s, storeId, medId);
  if (!item) throw new StockError('This medicine is not in stock', 'Yeh dawai stock mein nahi hai');
  if (!(stripPrice > 0)) throw new StockError('Enter the price of one strip', 'Ek pattay ki qeemat likhein');
  if (!Number.isInteger(lowAt) || lowAt < 0)
    throw new StockError('Enter a whole number for the low-stock warning', 'Kam stock ki warning ke liye poora number likhein');
  const next = withItem(s, storeId, medId, (i) => ({ ...i, stripPrice, lowAt }));
  if (item.stripPrice === stripPrice) return remember(s, next, storeId, ctx);
  const entry = note(namer(ctx), {
    storeId,
    at: ctx.now,
    kind: 'price',
    text: `Strip price Rs ${item.stripPrice} to Rs ${stripPrice}`,
    medId,
  });
  return commit(remember(s, { ...next, audit: [entry, ...next.audit] }, storeId, ctx), storeId, `Price of ${medName(med(medId))}`, ctx);
}

/**
 * Takes one change back, but only while it is still the last thing that happened in this store.
 * The record keeps both the change and the undo, and patients are told the corrected stock.
 */
export function undoChange(s: PharmacyState, storeId: string, changeId: string, ctx: Ctx): PharmacyState {
  const last = s.lastChange?.[storeId];
  if (last?.id !== changeId)
    throw new StockError(
      'Something else changed since then, so this cannot be taken back',
      'Is ke baad kuch aur badal chuka hai, is liye yeh wapas nahi ho sakta',
    );
  const name = namer(ctx);
  const undone = s.audit
    .filter((a) => a.id.startsWith(`a-${changeId}-`))
    .map((a) =>
      note(name, {
        ...a,
        at: ctx.now,
        kind: 'undo',
        text: `Taken back: ${a.text}`,
        change: a.change === undefined ? undefined : -a.change,
      }),
    );
  const next: PharmacyState = {
    ...s,
    stock: { ...s.stock, [storeId]: last.stock },
    holds: s.holds.map((h) => last.holds.find((x) => x.id === h.id) ?? h),
    audit: [...undone, ...s.audit],
  };
  return commit(settle(next, storeId), storeId, 'Undo', ctx);
}

/* ---------- Holds: the patient keeps medicines aside, the store bills them ---------- */

export const HOLD_HOURS = 2;

export interface HoldInput {
  storeId: string;
  name: string;
  phone: string;
  items: HoldItem[];
  fromPrescription: boolean;
}

/** Four digits that are easy to say at the counter. Made from the id, so the phone and the server get the same ones. */
function holdCode(id: string, taken: Set<string>): string {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
  for (let k = 0; ; k++) {
    const code = String(1000 + ((hash + k * 7919) % 9000));
    if (!taken.has(code)) return code;
  }
}

export function createHold(s: PharmacyState, h: HoldInput, ctx: Ctx): { state: PharmacyState; hold: Hold } {
  const name = namer(ctx);
  if (!h.items.length) throw new StockError('Choose at least one medicine', 'Kam az kam ek dawai chunein');
  for (const medId of new Set(h.items.map((i) => i.medId))) {
    const units = h.items.filter((i) => i.medId === medId).reduce((n, i) => n + i.units, 0);
    if (units > available(s, h.storeId, medId, ctx.now))
      throw new StockError(
        `${medName(med(medId))} was just sold. Choose another store`,
        `${medName(med(medId))} abhi bik gayi. Doosra store chunein`,
      );
  }
  const code = holdCode(ctx.id, new Set(s.holds.filter((x) => holdActive(x, ctx.now)).map((x) => x.code)));
  const hold: Hold = {
    ...h,
    id: name('h-'),
    code,
    phone: cleanPhone(h.phone),
    createdAt: ctx.now,
    expiresAt: ctx.now + HOLD_HOURS * 3_600_000,
    status: 'held',
  };
  const entry = note(name, { storeId: h.storeId, at: ctx.now, kind: 'hold', text: `Order ${code} kept aside for ${HOLD_HOURS} hours` });
  return { state: settle({ ...s, holds: [hold, ...s.holds], audit: [entry, ...s.audit] }, h.storeId), hold };
}

export function cancelHold(s: PharmacyState, holdId: string, ctx: Ctx): PharmacyState {
  const hold = s.holds.find((h) => h.id === holdId);
  if (hold?.status !== 'held')
    throw new StockError('This order was already billed or cancelled', 'Is order ka bill ban chuka hai ya cancel ho gaya');
  const next = {
    ...s,
    holds: s.holds.map((h) => (h.id === holdId ? { ...h, status: 'cancelled' as const } : h)),
    audit: [note(namer(ctx), { storeId: hold.storeId, at: ctx.now, kind: 'hold', text: `Order ${hold.code} cancelled` }), ...s.audit],
  };
  return remember(s, next, hold.storeId, ctx);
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
export function forgetCustomer(s: PharmacyState, customerId: string, ctx: Ctx): PharmacyState {
  const c = s.customers.find((x) => x.id === customerId);
  if (!c) return s;
  return {
    ...s,
    customers: s.customers.filter((x) => x.id !== customerId),
    sales: s.sales.map((x) => (x.customerId === customerId ? { ...x, customerId: null } : x)),
    audit: [
      note(namer(ctx), { storeId: c.storeId, at: ctx.now, kind: 'customer', text: 'Customer details deleted on request' }),
      ...s.audit,
    ],
  };
}
