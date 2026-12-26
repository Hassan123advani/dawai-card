import { describe, expect, it } from 'vitest';
import { clearOld, letter, liveHandler } from '../server/live.js';
import { memoryRooms, type RoomStore } from '../server/rooms.js';
import type { Action, Stamp } from '../src/lib/actions.js';
import { sellable } from '../src/lib/inventory.js';
import { unpack, type SharedState } from '../src/lib/share.js';

const start = Date.parse('2026-12-28T07:00:00Z');

function server(store: RoomStore = memoryRooms()) {
  let now = start;
  const handle = liveHandler(store, () => now);
  const post = async (body: unknown, headers: Record<string, string> = {}) => {
    const r = await handle(
      new Request('http://localhost/api/live', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }),
    );
    return { status: r.status, body: (await r.json()) as Reply };
  };
  return { post, store, wait: (ms: number) => (now += ms), now: () => now };
}
interface Reply {
  error?: string;
  room: string;
  device: string;
  version: number;
  phones: number;
  seededAt: number;
  state?: SharedState;
  verdicts: Record<string, { en: string; ru: string } | null>;
}

let n = 0;
const did = (action: Action, device = 'A', extra: Partial<Stamp> = {}) => ({
  action,
  stamp: { id: `action${String(++n).padStart(8, '0')}`, at: start, device, ...extra },
});
const sale = (units: number, medId = 'panadol-500'): Action => ({
  type: 'sale',
  input: {
    storeId: 's1',
    lines: [{ medId, units }],
    discount: 0,
    payment: 'cash',
    cashGiven: null,
    phone: '',
    customerName: '',
    holdId: null,
  },
});
const panadol = (s: SharedState) =>
  sellable(
    s.stock.s1.find((i) => i.medId === 'panadol-500'),
    start,
  );

describe('a shared practice', () => {
  it('starts, lets a second phone in, and both see the same stock', async () => {
    const { post } = server();
    const a = await post({ op: 'create' });
    expect(a.body.room).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(a.body.device).toBe('A');
    const b = await post({ op: 'join', room: a.body.room });
    expect(b.body).toMatchObject({ device: 'B', phones: 2, version: 1 });
    expect(b.body.state!.stock).toEqual(a.body.state!.stock);
    expect(unpack(b.body.state!, b.body.seededAt).sales.length).toBeGreaterThan(200);
    expect(JSON.stringify(a.body).length).toBeLessThan(110_000);
  });

  it('a bill on one phone reaches the other, and a quiet question costs almost nothing', async () => {
    const { post } = server();
    const { room, state } = (await post({ op: 'create' })).body;
    const bill = did(sale(10));
    const a = await post({ op: 'sync', room, since: 1, actions: [bill] });
    expect(a.body.verdicts[bill.stamp.id]).toBeNull();
    const b = await post({ op: 'sync', room, since: 1, actions: [] });
    expect(b.body.version).toBe(2);
    expect(panadol(b.body.state!)).toBe(panadol(state!) - 10);
    expect(b.body.state!.published.s1.items['panadol-500'].units).toBe(panadol(state!) - 10);
    expect(b.body.state!.sales[0].no).toBe('SC-A0001');
    const quiet = await post({ op: 'sync', room, since: 2, actions: [] });
    expect(quiet.body.state).toBeUndefined();
    expect(JSON.stringify(quiet.body).length).toBeLessThan(120);
  });

  it('the same message twice is one bill', async () => {
    const { post } = server();
    const { room, state } = (await post({ op: 'create' })).body;
    const bill = did(sale(10));
    await post({ op: 'sync', room, since: 1, actions: [bill] });
    const again = await post({ op: 'sync', room, since: 1, actions: [bill] });
    expect(again.body.verdicts[bill.stamp.id]).toBeNull();
    expect(again.body.version).toBe(2);
    expect(panadol(again.body.state!)).toBe(panadol(state!) - 10);
    expect(again.body.state!.sales).toHaveLength(1);
  });

  it('two phones selling the last strips at the same moment: one wins, the other is told', async () => {
    const { post } = server();
    const { room, state } = (await post({ op: 'create' })).body;
    const all = panadol(state!);
    const [x, y] = [did(sale(all), 'A'), did(sale(all), 'B')];
    const [a, b] = await Promise.all([
      post({ op: 'sync', room, since: 1, actions: [x] }),
      post({ op: 'sync', room, since: 1, actions: [y] }),
    ]);
    const verdicts = [a.body.verdicts[x.stamp.id], b.body.verdicts[y.stamp.id]];
    expect(verdicts.filter((v) => v === null)).toHaveLength(1);
    expect(verdicts.find((v) => v !== null)).toMatchObject({
      en: expect.stringMatching(/left to sell/),
      ru: expect.stringMatching(/baqi/),
    });
    const end = await post({ op: 'sync', room, since: 0, actions: [] });
    expect(panadol(end.body.state!)).toBe(0);
    expect(end.body.state!.sales).toHaveLength(1);
  });

  it('many phones at once lose nothing', async () => {
    const { post } = server();
    const { room, state } = (await post({ op: 'create' })).body;
    const phones = 'ABCDEFGH'.split('');
    const all = await Promise.all(phones.map((d) => post({ op: 'sync', room, since: 1, actions: [did(sale(2), d)] })));
    expect(all.every((r) => r.status === 200)).toBe(true);
    const end = (await post({ op: 'sync', room, since: 0, actions: [] })).body.state!;
    expect(panadol(end)).toBe(panadol(state!) - 16);
    expect(new Set(end.sales.map((s) => s.no)).size).toBe(8);
  });

  it('an offline bill is accepted late, with its own time and any gap written down', async () => {
    const { post, wait } = server();
    const { room, state } = (await post({ op: 'create' })).body;
    await post({ op: 'sync', room, since: 1, actions: [did(sale(panadol(state!) - 4), 'B')] });
    wait(3_600_000);
    const late = did(sale(10), 'A', { offline: true });
    const r = await post({ op: 'sync', room, since: 2, actions: [late] });
    expect(r.body.verdicts[late.stamp.id]).toBeNull();
    expect(r.body.state!.sales[0]).toMatchObject({ at: start, no: 'SC-A0001' });
    expect(panadol(r.body.state!)).toBe(0);
    expect(r.body.state!.audit[0].text).toMatch(/sold 6 more/);
  });

  it('an order made on one phone can be billed on the other', async () => {
    const { post } = server();
    const { room } = (await post({ op: 'create' })).body;
    const order = did(
      {
        type: 'hold',
        input: {
          storeId: 's3',
          name: 'Test',
          phone: '03001234567',
          items: [{ medId: 'augmentin-625', units: 12 }],
          fromPrescription: true,
        },
      },
      'B',
    );
    const held = (await post({ op: 'sync', room, since: 1, actions: [order] })).body.state!.holds[0];
    expect(held).toMatchObject({ status: 'held', id: `h-${order.stamp.id}-0` });
    const bill = did({
      type: 'sale',
      input: {
        storeId: 's3',
        lines: [{ medId: 'augmentin-625', units: 12 }],
        discount: 0,
        payment: 'cash',
        cashGiven: null,
        phone: '03001234567',
        customerName: '',
        holdId: held.id,
      },
    });
    const after = (await post({ op: 'sync', room, since: 2, actions: [bill] })).body.state!;
    expect(after.holds[0].status).toBe('collected');
    expect(after.sales[0].holdId).toBe(held.id);
  });

  it('a phone is never taken back to an older copy when two servers answer', async () => {
    const store = memoryRooms();
    const one = server(store);
    const two = server(store);
    const { room } = (await one.post({ op: 'create' })).body;
    // The second server remembers version 1, then the first one saves version 2.
    await two.post({ op: 'sync', room, since: 1, actions: [] });
    const saved = (await one.post({ op: 'sync', room, since: 1, actions: [did(sale(1))] })).body;
    const news = (await two.post({ op: 'sync', room, since: saved.version, actions: [] })).body;
    expect(news.version).toBe(saved.version);
  });

  it('dates a bill by its own clock, not by the phone, unless it was made offline', async () => {
    const { post, now, wait } = server();
    const { room } = (await post({ op: 'create' })).body;
    wait(3_600_000);
    const wrongClock = did(sale(1), 'A', { at: start - 40 * 86_400_000 });
    const madeOffline = did(sale(1), 'A', { at: start + 60_000, offline: true });
    const { state } = (await post({ op: 'sync', room, since: 1, actions: [wrongClock, madeOffline] })).body;
    expect(state!.sales.map((s) => s.at).sort()).toEqual([start + 60_000, now()]);
  });

  it('starting over reaches everyone', async () => {
    const { post, wait } = server();
    const { room } = (await post({ op: 'create' })).body;
    await post({ op: 'sync', room, since: 1, actions: [did(sale(10))] });
    wait(60_000);
    const r = await post({ op: 'sync', room, since: 2, actions: [did({ type: 'reset' }, 'B', { at: start + 60_000 })] });
    expect(r.body.state!.sales).toHaveLength(0);
    expect(r.body.seededAt).toBe(start + 60_000);
  });
});

describe('the door', () => {
  it('stays closed without the right code, and closes for good when ended', async () => {
    const { post } = server();
    expect((await post({ op: 'sync', room: 'A'.repeat(22), since: 0, actions: [] })).status).toBe(404);
    expect((await post({ op: 'join', room: 'short' })).status).toBe(400);
    const { room } = (await post({ op: 'create' })).body;
    await post({ op: 'end', room });
    expect((await post({ op: 'sync', room, since: 0, actions: [] })).status).toBe(404);
  });

  it('keeps the secret itself out of the database', async () => {
    const keys: string[] = [];
    const inner = memoryRooms();
    const { post } = server({ ...inner, write: (k, r, t) => (keys.push(k), inner.write(k, r, t)) });
    const { room } = (await post({ op: 'create' })).body;
    expect(keys[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(keys[0]).not.toContain(room);
  });

  it('refuses anything it does not know', async () => {
    const { post } = server();
    const { room } = (await post({ op: 'create' })).body;
    const bad = async (action: unknown) =>
      (await post({ op: 'sync', room, since: 1, actions: [{ action, stamp: did({ type: 'reset' }).stamp }] })).status;
    expect(await bad({ type: 'sale', input: { ...(sale(1) as { input: object }).input, total: 1 } })).toBe(400);
    expect(await bad(sale(-5))).toBe(400);
    expect(await bad(sale(1.5))).toBe(400);
    expect(await bad(sale(1, 'made-up'))).toBe(400);
    expect(await bad({ type: 'deleteEverything' })).toBe(400);
    expect((await post('not json')).status).toBe(400);
    expect((await post(`"${'x'.repeat(130_000)}"`)).status).toBe(413);
    expect((await post({ op: 'create' }, { origin: 'https://elsewhere.example' })).status).toBe(403);
    expect((await post({ op: 'create' }, { origin: 'null' })).status).toBe(403);
    expect((await post({ op: 'create' }, { origin: 'http://localhost' })).status).toBe(200);
    expect((await liveHandler(memoryRooms())(new Request('http://localhost/api/live'))).status).toBe(405);
  });

  it('slows down whoever starts too many', async () => {
    const { post } = server();
    let last = 200;
    for (let i = 0; i < 61; i++) last = (await post({ op: 'create' })).status;
    expect(last).toBe(429);
  });

  it('forgets practices nobody used for two weeks', async () => {
    const { post, wait } = server();
    const { room } = (await post({ op: 'create' })).body;
    wait(15 * 86_400_000);
    await post({ op: 'create' });
    expect((await post({ op: 'sync', room, since: 0, actions: [] })).status).toBe(404);
  });

  it('the nightly cleanup deletes only what nobody used', async () => {
    const { post, wait, store, now } = server();
    const old = (await post({ op: 'create' })).body.room;
    wait(10 * 86_400_000);
    const used = (await post({ op: 'create' })).body.room;
    wait(5 * 86_400_000);
    expect(await clearOld(store, now())).toBe(1);
    expect((await post({ op: 'sync', room: old, since: 0, actions: [] })).status).toBe(404);
    expect((await post({ op: 'sync', room: used, since: 0, actions: [] })).status).toBe(200);
  });

  it('says busy, without details, when the database is down', async () => {
    const quiet = console.error;
    console.error = () => {};
    const { post } = server({ ...memoryRooms(), read: () => Promise.reject(new Error('secret detail')) });
    const r = await post({ op: 'join', room: 'A'.repeat(22) });
    console.error = quiet;
    expect(r).toEqual({ status: 503, body: { error: 'busy' } });
  });

  it('gives every phone its own letter', () => expect([1, 2, 26, 27, 53].map(letter)).toEqual(['A', 'B', 'Z', 'AA', 'BA']));
});
