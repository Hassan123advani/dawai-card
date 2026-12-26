import { describe, expect, it } from 'vitest';
import { seedPharmacy } from '../src/data/seed';
import { STORES } from '../src/data/stores';
import { compareStores, sortOffers } from '../src/lib/basket';
import { toCsv } from '../src/lib/files';
import { cleanPhone, inStrips, maskPhone, validPhone } from '../src/lib/format';
import {
  available,
  buyable,
  cancelHold,
  cancelSale,
  completeSale,
  createHold,
  customerSales,
  flushQueue,
  forgetCustomer,
  health,
  restock,
  saveCount,
  sellable,
  stockItem,
  StockError,
  undoChange,
  writeOff,
  type SaleInput,
} from '../src/lib/inventory';
import type { PharmacyState } from '../src/lib/types';

const now = new Date(2026, 11, 26, 12, 0).getTime();
let step = 0;
const on = () => ({ now, online: true, id: `t${++step}` });
const off = () => ({ now, online: false, id: `t${++step}` });
const fresh = () => seedPharmacy(now);
const have = (s: PharmacyState, medId: string, storeId = 's1') => sellable(stockItem(s, storeId, medId), now);
const sale = (p: Partial<SaleInput> = {}): SaleInput => ({
  storeId: 's1',
  lines: [{ medId: 'panadol-500', units: 10 }],
  discount: 0,
  payment: 'cash',
  cashGiven: null,
  phone: '',
  customerName: '',
  holdId: null,
  ...p,
});

describe('billing', () => {
  it('takes sold tablets out of stock and out of what patients see', () => {
    const s = fresh();
    const { state, sale: b } = completeSale(s, sale({ lines: [{ medId: 'panadol-500', units: 23 }] }), on());
    expect(have(state, 'panadol-500')).toBe(have(s, 'panadol-500') - 23);
    expect(state.published.s1.items['panadol-500'].units).toBe(have(s, 'panadol-500') - 23);
    expect(b.no).toMatch(/^SC-\d{5}$/);
    expect(b.total).toBe(b.lines.reduce((n, l) => n + l.total, 0));
    expect(state.audit[0]).toMatchObject({ kind: 'sale', change: -23 });
    expect(have(s, 'panadol-500')).toBe(180);
  });

  it('sells the batch that expires first and never an expired one', () => {
    let s = fresh();
    s = {
      ...s,
      stock: {
        ...s.stock,
        s1: s.stock.s1.map((i) =>
          i.medId === 'panadol-500'
            ? {
                ...i,
                batches: [
                  { id: 'late', no: 'L', expiry: '2028-01', units: 50 },
                  { id: 'old', no: 'O', expiry: '2026-11', units: 50 },
                  { id: 'soon', no: 'S', expiry: '2027-01', units: 5 },
                ],
              }
            : i,
        ),
      },
    };
    const { sale: b } = completeSale(s, sale(), on());
    expect(b.lines[0].batches).toEqual([
      { batchId: 'soon', no: 'S', units: 5 },
      { batchId: 'late', no: 'L', units: 5 },
    ]);
    expect(() => completeSale(s, sale({ lines: [{ medId: 'panadol-500', units: 56 }] }), on())).toThrow(StockError);
  });

  it('refuses impossible bills', () => {
    const s = fresh();
    expect(() => completeSale(s, sale({ lines: [] }), on())).toThrow(/empty/);
    expect(() => completeSale(s, sale({ lines: [{ medId: 'panadol-500', units: 9999 }] }), on())).toThrow(/left to sell/);
    expect(() => completeSale(s, sale({ lines: [{ medId: 'augmentin-625', units: 5 }] }), on())).toThrow(/full strips/);
    expect(() => completeSale(s, sale({ cashGiven: 1 }), on())).toThrow(/less than/);
    expect(() =>
      completeSale(
        s,
        sale({
          lines: [
            { medId: 'panadol-500', units: 100 },
            { medId: 'panadol-500', units: 100 },
          ],
        }),
        on(),
      ),
    ).toThrow(StockError);
  });

  it('cancelling a bill puts every tablet back where it came from', () => {
    const s = fresh();
    const done = completeSale(
      s,
      sale({
        lines: [
          { medId: 'panadol-500', units: 70 },
          { medId: 'brufen-400', units: 7 },
        ],
      }),
      on(),
    );
    const back = cancelSale(done.state, done.sale.id, 'Wrong medicine', on());
    expect(back.stock.s1).toEqual(s.stock.s1);
    expect(back.sales.find((x) => x.id === done.sale.id)?.status).toBe('cancelled');
    expect(() => cancelSale(back, done.sale.id, 'again', on())).toThrow(StockError);
  });

  it('recognises a returning customer by phone, however it is typed', () => {
    const one = completeSale(fresh(), sale({ phone: '0321 1234567', customerName: 'Test' }), on());
    const two = completeSale(one.state, sale({ phone: '+92 321 1234567' }), on());
    expect(two.sale.customerId).toBe(one.sale.customerId);
    expect(customerSales(two.state, one.sale.customerId!)).toHaveLength(2);
    const gone = forgetCustomer(two.state, one.sale.customerId!, on());
    expect(gone.customers.some((c) => c.phone === '03211234567')).toBe(false);
    expect(gone.sales.filter((x) => x.id === two.sale.id)[0].customerId).toBeNull();
  });
});

describe('stock changes', () => {
  it('restock adds a batch, joins the same batch, and rejects an expired one', () => {
    const s = fresh();
    const add = { storeId: 's1', medId: 'risek-20', batchNo: 'rx1', expiry: '2028-03', units: 28, stripPrice: 330 };
    const a = restock(s, add, on());
    expect(have(a, 'risek-20')).toBe(28);
    const b = restock(a, add, on());
    expect(stockItem(b, 's1', 'risek-20')!.batches.filter((x) => x.no === 'RX1')).toHaveLength(1);
    expect(have(b, 'risek-20')).toBe(56);
    expect(b.published.s1.items['risek-20'].units).toBe(56);
    expect(() => restock(s, { ...add, expiry: '2026-11' }, on())).toThrow(/expired/);
    expect(() => restock(s, { ...add, units: 0 }, on())).toThrow(StockError);
  });

  it('a count needs a reason for every difference and writes it down', () => {
    const s = fresh();
    expect(() => saveCount(s, 's1', [{ medId: 'panadol-500', counted: 170, seen: 180, reason: '' }], on())).toThrow(/reason/);
    const down = saveCount(s, 's1', [{ medId: 'panadol-500', counted: 170, seen: 180, reason: 'Damaged' }], on());
    expect(have(down, 'panadol-500')).toBe(170);
    expect(down.audit[0]).toMatchObject({ kind: 'count', change: -10, reason: 'Damaged' });
    expect(have(saveCount(down, 's1', [{ medId: 'panadol-500', counted: 175, seen: 170, reason: 'Found' }], on()), 'panadol-500')).toBe(
      175,
    );
    expect(saveCount(s, 's1', [{ medId: 'panadol-500', counted: 180, seen: 180, reason: '' }], on()).audit[0].text).toMatch(/all matched/);
  });

  it('an undo gives the stock back but keeps both steps in the record', () => {
    const before = fresh();
    const change = { storeId: 's1', medId: 'risek-20', batchNo: 'rx1', expiry: '2028-03', units: 28, stripPrice: 330 };
    const after = restock(before, change, { now, online: true, id: 'first' });
    const back = undoChange(after, 's1', 'first', on());
    expect(back.stock).toEqual(before.stock);
    expect(back.published.s1.items['risek-20'].units).toBe(have(before, 'risek-20'));
    expect(back.audit[0]).toMatchObject({ kind: 'undo', change: -28 });
    expect(back.audit).toHaveLength(before.audit.length + 2 * (after.audit.length - before.audit.length));
    expect(undoChange(after, 's1', 'first', off()).queue).toHaveLength(1);
  });

  it('an undo never erases a bill made after the change, but another store does not matter', () => {
    const change = { storeId: 's1', medId: 'risek-20', batchNo: 'rx1', expiry: '2028-03', units: 28, stripPrice: 330 };
    const added = restock(fresh(), change, { now, online: true, id: 'first' });
    expect(() => undoChange(completeSale(added, sale(), on()).state, 's1', 'first', on())).toThrow(/cannot be taken back/);
    const elsewhere = completeSale(added, sale({ storeId: 's3' }), on()).state;
    expect(have(undoChange(elsewhere, 's1', 'first', on()), 'risek-20')).toBe(0);
    expect(() => undoChange(undoChange(added, 's1', 'first', on()), 's1', 'first', on())).toThrow(StockError);
  });

  it('a count does not undo sales made at another counter meanwhile', () => {
    const sold = completeSale(fresh(), sale(), on()).state;
    const counted = saveCount(sold, 's1', [{ medId: 'panadol-500', counted: 178, seen: 180, reason: 'Missing' }], on());
    expect(have(counted, 'panadol-500')).toBe(168);
  });

  it('an offline bill is recorded even when the last strip is gone, and says so', () => {
    const almost = completeSale(fresh(), sale({ lines: [{ medId: 'panadol-500', units: 175 }] }), on()).state;
    const { state, sale: b } = completeSale(almost, sale(), { ...on(), settled: true });
    expect(b.lines[0]).toMatchObject({ units: 10, batches: [{ units: 5 }] });
    expect(have(state, 'panadol-500')).toBe(0);
    expect(state.audit[0].text).toMatch(/sold 5 more than the system had/);
    expect(have(cancelSale(state, b.id, 'x', on()), 'panadol-500')).toBe(5);
  });

  it('one order cannot be billed twice', () => {
    const { state, hold } = createHold(
      fresh(),
      { storeId: 's2', name: '', phone: '03001234567', items: [{ medId: 'panadol-500', units: 10 }], fromPrescription: false },
      on(),
    );
    const once = completeSale(state, sale({ storeId: 's2', holdId: hold.id }), on()).state;
    expect(() => completeSale(once, sale({ storeId: 's2', holdId: hold.id }), on())).toThrow(/already billed/);
    expect(() =>
      createHold(
        fresh(),
        {
          storeId: 's2',
          name: '',
          phone: '',
          items: [
            { medId: 'panadol-500', units: 100 },
            { medId: 'panadol-500', units: 100 },
          ],
          fromPrescription: false,
        },
        on(),
      ),
    ).toThrow(StockError);
  });

  it('says what is wrong in both languages', () => {
    try {
      completeSale(fresh(), sale({ lines: [] }), on());
    } catch (e) {
      expect([(e as StockError).say('en'), (e as StockError).say('ru')]).toEqual(['The bill is empty', 'Bill khali hai']);
    }
  });

  it('shows expired batches and removes them with a record', () => {
    const s = fresh();
    const item = s.stock.s1.find((i) => health(i, now).expired.length)!;
    const bad = health(item, now).expired[0];
    const next = writeOff(s, 's1', item.medId, bad.id, 'Expired', on());
    expect(health(stockItem(next, 's1', item.medId)!, now).expired).toHaveLength(0);
    expect(next.audit[0]).toMatchObject({ kind: 'writeoff', change: -bad.units });
  });
});

describe('patients and stores together', () => {
  const needs = [
    { medId: 'augmentin-625', units: 10 },
    { medId: 'panadol-500', units: 9 },
    { medId: 'risek-20', units: 5 },
  ];
  const home = { lat: 24.921, lng: 67.0914 };

  it('rounds up to full strips only where a strip cannot be cut', () => {
    expect(buyable('augmentin-625', 10)).toBe(12);
    expect(buyable('panadol-500', 9)).toBe(9);
  });

  it('puts stores with the whole prescription first, cheapest on top', () => {
    const offers = sortOffers(compareStores(needs, fresh(), home, now), 'cheap');
    expect(offers[0].complete).toBe(true);
    const full = offers.filter((o) => o.complete);
    expect(full.map((o) => o.total)).toEqual([...full.map((o) => o.total)].sort((a, b) => a - b));
    const s1 = offers.find((o) => o.store.id === 's1')!;
    expect(s1.complete).toBe(false);
    expect(s1.lines[2].swaps.map((x) => x.medId)).toEqual(['losec-20']);
    expect(offers.find((o) => o.store.id === 's5')!.old).toBe(true);
    expect(sortOffers(offers, 'near')[0].complete).toBe(true);
  });

  it('a hold keeps tablets for the patient and only the patient', () => {
    const s = fresh();
    const { state, hold } = createHold(
      s,
      { storeId: 's2', name: 'A', phone: '03001234567', items: [{ medId: 'augmentin-625', units: 48 }], fromPrescription: true },
      on(),
    );
    const seen = (at: number) =>
      compareStores([{ medId: 'augmentin-625', units: 6 }], state, home, at).find((o) => o.store.id === 's2')!.lines[0].inStock;
    expect(seen(now)).toBe(0);
    expect(seen(now + 3 * 3_600_000)).toBe(48);
    expect(available(state, 's2', 'augmentin-625', now)).toBe(0);
    expect(available(state, 's2', 'augmentin-625', now + 3 * 3_600_000)).toBe(48);
    const buy = (holdId: string | null) =>
      completeSale(state, sale({ storeId: 's2', lines: [{ medId: 'augmentin-625', units: 6 }], holdId }), on());
    expect(() => buy(null)).toThrow(StockError);
    expect(buy(hold.id).state.holds[0].status).toBe('collected');
    expect(available(cancelHold(state, hold.id, on()), 's2', 'augmentin-625', now)).toBe(48);
  });

  it('offline bills wait in line, and patients see them once the store is back', () => {
    const s = fresh();
    const { state } = completeSale(s, sale(), off());
    expect(have(state, 'panadol-500')).toBe(170);
    expect(state.published.s1.items['panadol-500'].units).toBe(180);
    expect(state.queue).toHaveLength(1);
    const sent = flushQueue(state, now + 1000);
    expect(sent.published.s1.items['panadol-500'].units).toBe(170);
    expect(sent.queue).toHaveLength(0);
    expect(sent.sales.every((x) => x.synced)).toBe(true);
  });
});

describe('demo data and helpers', () => {
  it('is the same every time and never negative', () => {
    expect(seedPharmacy(now)).toEqual(seedPharmacy(now));
    const s = fresh();
    for (const st of STORES) for (const i of s.stock[st.id]) expect(i.batches.every((b) => b.units > 0)).toBe(true);
    expect(s.sales.every((x) => x.sample && x.at <= now)).toBe(true);
    expect(JSON.stringify(s).length).toBeLessThan(900_000);
  });

  it('formats phones and strips', () => {
    expect(cleanPhone('0092-300-1234567')).toBe('03001234567');
    expect(validPhone('0300 123456')).toBe(false);
    expect(maskPhone('03001234567')).toBe('0300 ****567');
    const tab = { strip: 10, form: 'tablet' } as const;
    expect(inStrips(24, tab, 'en')).toBe('2 strips and 4 tablets');
    expect(inStrips(20, tab, 'en')).toBe('2 strips');
    expect(inStrips(1, { strip: 14, form: 'capsule' }, 'en')).toBe('1 capsule');
    expect(inStrips(12, tab, 'ru')).toBe('1 patta aur 2 goliyan');
  });

  it('writes spreadsheet files that cannot run formulas', () => {
    expect(toCsv(['a'], [['=1+1'], ['x,"y"'], [-5]])).toBe('a\r\n\'=1+1\r\n"x,""y"""\r\n-5');
  });
});
