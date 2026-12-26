import { addDays, addMonths, fromKey, storeDate, storeMidnight } from '../lib/dates.js';
import { isExpired, publish } from '../lib/inventory.js';
import type { AuditEntry, Batch, Customer, PharmacyState, Sale, StockItem } from '../lib/types';
import { MEDICINES, med } from './medicines.js';
import { STORES, store } from './stores.js';

/** Same numbers every time, so a demo looks the same on every phone. */
function random(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sample price of one strip, in rupees. Not real market prices. */
const PRICE: Record<string, number> = {
  'panadol-500': 34,
  'calpol-500': 30,
  'brufen-400': 46,
  'arinac-forte': 98,
  'ponstan-250': 62,
  'disprin-300': 26,
  'loprin-75': 32,
  'augmentin-625': 262,
  'augmentin-375': 188,
  'amoxil-500': 172,
  'azomax-250': 335,
  'zithromax-250': 468,
  'cefspan-400': 485,
  'cefiget-400': 420,
  'ciproxin-500': 615,
  'novidat-500': 438,
  'flagyl-400': 48,
  'risek-20': 328,
  'losec-20': 452,
  'nexum-40': 565,
  'motilium-10': 118,
  'zyrtec-10': 112,
  'rigix-10': 88,
  'glucophage-500': 54,
  'neodipar-500': 45,
  'getryl-2': 122,
  'amaryl-2': 258,
  'norvasc-5': 192,
  'sofvasc-5': 128,
  'concor-5': 212,
  'lipiget-10': 184,
  'lipitor-10': 425,
  'warfarin-5': 60,
  'thyroxine-50': 46,
  'cac-1000': 248,
  'surbex-z': 165,
};

const LEVEL: Record<string, number> = { s1: 1, s2: 1.03, s3: 0.95, s4: 0.97, s5: 1.09 };

/** Stock set by hand so the practice prescriptions show every situation: complete, short, missing with a same-salt choice. */
const FIXED: Record<string, Record<string, number>> = {
  s1: {
    'risek-20': 0,
    'losec-20': 84,
    'augmentin-625': 72,
    'panadol-500': 180,
    'brufen-400': 90,
    'arinac-forte': 60,
    'zyrtec-10': 70,
    'thyroxine-50': 120,
    'glucophage-500': 200,
    'norvasc-5': 90,
    'cac-1000': 60,
    'flagyl-400': 14,
  },
  s2: {
    'risek-20': 98,
    'augmentin-625': 48,
    'panadol-500': 140,
    'arinac-forte': 0,
    'brufen-400': 80,
    'zyrtec-10': 40,
    'thyroxine-50': 0,
    'glucophage-500': 120,
    'norvasc-5': 60,
    'cac-1000': 50,
  },
  s3: {
    'risek-20': 56,
    'augmentin-625': 60,
    'panadol-500': 220,
    'zyrtec-10': 0,
    'rigix-10': 60,
    'brufen-400': 100,
    'arinac-forte': 50,
    'thyroxine-50': 90,
    'glucophage-500': 180,
    'norvasc-5': 120,
    'cac-1000': 40,
  },
  s4: {
    'risek-20': 42,
    'augmentin-625': 6,
    'panadol-500': 90,
    'brufen-400': 60,
    'arinac-forte': 40,
    'zyrtec-10': 50,
    'thyroxine-50': 60,
    'glucophage-500': 100,
    'norvasc-5': 0,
    'sofvasc-5': 80,
    'cac-1000': 40,
  },
  s5: {
    'risek-20': 70,
    'augmentin-625': 54,
    'panadol-500': 160,
    'brufen-400': 90,
    'arinac-forte': 60,
    'zyrtec-10': 80,
    'thyroxine-50': 100,
    'glucophage-500': 150,
    'norvasc-5': 90,
    'cac-1000': 60,
  },
};

const SHELVES = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2'];

function seedStock(storeId: string, now: number): StockItem[] {
  const rnd = random(storeId.charCodeAt(1) * 7919);
  const month = storeDate(now).slice(0, 7);
  return MEDICINES.map((m, i): StockItem => {
    const fixed = FIXED[storeId]?.[m.id];
    const units = fixed ?? (rnd() < 0.05 ? 0 : Math.round(4 + rnd() * 14) * m.strip);
    const price = Math.round(PRICE[m.id] * LEVEL[storeId] * (0.97 + rnd() * 0.06));
    const no = () => `${m.brand.slice(0, 2).toUpperCase()}${String(Math.floor(100 + rnd() * 900))}`;
    const batches: Batch[] = [];
    const add = (n: number, ahead: number) =>
      n > 0 && batches.push({ id: `${storeId}-${m.id}-${batches.length}`, no: no(), expiry: addMonths(month, ahead), units: n });

    // A few batches close to expiry and a couple already past it, so the alerts have something to show.
    if (units > m.strip * 3 && i % 7 === 2) {
      add(m.strip * 2, 1 + (i % 2));
      add(units - m.strip * 2, 14);
    } else if (units > m.strip * 6) {
      const first = Math.round(units / m.strip / 3) * m.strip;
      add(first, 8);
      add(units - first, 20);
    } else add(units, 12);
    if (i % 17 === 5) add(m.strip, -1);
    batches.sort((a, b) => a.expiry.localeCompare(b.expiry));
    return { medId: m.id, stripPrice: price, lowAt: m.strip * 3, shelf: SHELVES[Math.floor(i / 3.4)], batches };
  });
}

const FIRST = ['Ahmed', 'Bilal', 'Fatima', 'Hina', 'Imran', 'Kiran', 'Nadia', 'Omar', 'Rabia', 'Salman', 'Tariq', 'Zainab'];

/** Two weeks of made-up bills per store, marked as sample everywhere they appear. */
function seedSales(storeId: string, stock: StockItem[], now: number): { sales: Sale[]; customers: Customer[]; count: number } {
  const rnd = random(storeId.charCodeAt(1) * 104729);
  const customers: Customer[] = FIRST.map((name, i) => ({
    id: `${storeId}-cust-${i}`,
    storeId,
    phone: `0300000${storeId.slice(1)}${String(100 + i)}`,
    name: `${name} (sample)`,
    createdAt: now - 40 * 86_400_000,
    sample: true,
  }));
  const popular = [
    'panadol-500',
    'panadol-500',
    'brufen-400',
    'risek-20',
    'losec-20',
    'zyrtec-10',
    'augmentin-625',
    'glucophage-500',
    'norvasc-5',
    'surbex-z',
    'flagyl-400',
    'cac-1000',
    'calpol-500',
    'lipiget-10',
    'loprin-75',
  ];
  const sales: Sale[] = [];
  const today = storeDate(now);
  let count = 0;
  for (let d = 13; d >= 0; d--) {
    const midnight = storeMidnight(addDays(today, -d));
    const sunday = fromKey(addDays(today, -d)).getDay() === 0;
    const bills = Math.round((storeId === 's1' ? 6 : 4) + rnd() * 5 + (sunday ? 2 : 0));
    const times = Array.from({ length: bills }, () => Math.round(midnight + (10 + rnd() * 11.5) * 3_600_000)).sort((a, b) => a - b);
    for (const at of times) {
      if (at > now) continue;
      const picks = [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => popular[Math.floor(rnd() * popular.length)]))];
      const lines = picks.map((medId) => {
        const m = med(medId);
        const item = stock.find((s) => s.medId === medId)!;
        const units = m.loose && rnd() < 0.3 ? 3 + Math.floor(rnd() * 5) : m.strip * (1 + Math.floor(rnd() * 2));
        const batch = item.batches.find((b) => !isExpired(b, now));
        return {
          medId,
          units,
          unitPrice: item.stripPrice / m.strip,
          total: Math.round((item.stripPrice / m.strip) * units),
          batches: batch ? [{ batchId: batch.id, no: batch.no, units }] : [],
        };
      });
      const subtotal = lines.reduce((s, l) => s + l.total, 0);
      count++;
      sales.push({
        id: `${storeId}-sale-${count}`,
        no: `${store(storeId).billPrefix}-${String(count).padStart(5, '0')}`,
        storeId,
        at,
        lines,
        subtotal,
        discount: 0,
        total: subtotal,
        payment: rnd() < 0.75 ? 'cash' : rnd() < 0.5 ? 'wallet' : 'card',
        cashGiven: null,
        customerId: rnd() < 0.6 ? customers[Math.floor(rnd() * customers.length)].id : null,
        holdId: null,
        status: 'paid',
        synced: true,
        sample: true,
      });
    }
  }
  const seen = new Set(sales.map((s) => s.customerId));
  return { sales: sales.reverse(), customers: customers.filter((c) => seen.has(c.id)), count };
}

export function seedPharmacy(now: number): PharmacyState {
  const stock: PharmacyState['stock'] = {};
  const sales: Sale[] = [];
  const customers: Customer[] = [];
  const audit: AuditEntry[] = [];
  const billCounter: Record<string, number> = {};
  for (const s of STORES) {
    stock[s.id] = seedStock(s.id, now);
    const made = seedSales(s.id, stock[s.id], now);
    sales.push(...made.sales);
    customers.push(...made.customers);
    billCounter[s.id] = made.count;
    for (const [i, medId] of ['panadol-500', 'glucophage-500', 'augmentin-625'].entries()) {
      const item = stock[s.id].find((x) => x.medId === medId)!;
      audit.push({
        id: `${s.id}-audit-${i}`,
        storeId: s.id,
        at: now - (i + 2) * 86_400_000,
        kind: 'restock',
        text: `Batch ${item.batches[0]?.no ?? 'A100'}`,
        medId,
        change: med(medId).strip * 10,
        sample: true,
      });
    }
  }
  let state: PharmacyState = {
    stock,
    published: {},
    sales: sales.sort((a, b) => b.at - a.at),
    customers,
    audit,
    holds: [],
    queue: [],
    billCounter,
  };
  // Minutes since each store last sent its stock. The last one is over a day old, to show the "call first" warning.
  const sentAgo: Record<string, number> = { s1: 2, s2: 9, s3: 14, s4: 26, s5: 60 * 31 };
  for (const s of STORES) state = publish(state, s.id, now - sentAgo[s.id] * 60_000);
  return state;
}
