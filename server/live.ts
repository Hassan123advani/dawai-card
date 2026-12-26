import { createHash, randomBytes } from 'node:crypto';
import { seedPharmacy } from '../src/data/seed.js';
import { applyAction } from '../src/lib/actions.js';
import { StockError } from '../src/lib/inventory.js';
import { pack } from '../src/lib/share.js';
import type { Found, Room, RoomStore } from './rooms.js';
import { message, type Message } from './schema.js';

/**
 * One address for shared practices. A phone sends what it did and the version it knows,
 * and gets back a verdict for each change and the newest state.
 */

const DAY = 86_400_000;
/** A practice nobody changed for this long is deleted, with every name and number in it. */
export const KEEP_DAYS = 14;
const BIGGEST = 120_000;
const TRIES = 8;
/** Phones asking at the same moment share one database read. */
const FRESH_FOR = 700;

/** The nightly cleanup. */
export async function clearOld(rooms: RoomStore, now: number): Promise<number> {
  let total = 0;
  for (let round = 0; round < 20; round++) {
    const n = await rooms.sweep(now - KEEP_DAYS * DAY);
    total += n;
    if (n < 100) break;
  }
  return total;
}

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const sha = (secret: string) => createHash('sha256').update(secret).digest('hex');

/** 1 is A, 26 is Z, 27 is AA. */
export const letter = (n: number): string => (n > 26 ? letter(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));

/** Counts in this server's memory. It stops a runaway phone or a simple script, not a determined attacker. */
function limiter(most: number, per: number) {
  const seen = new Map<string, { n: number; until: number }>();
  return (who: string, now: number) => {
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until < now) seen.delete(k);
    const s = seen.get(who);
    if (!s || s.until < now) seen.set(who, { n: 1, until: now + per });
    else if (++s.n > most) return false;
    return true;
  };
}

export function liveHandler(rooms: RoomStore, clock = () => Date.now()) {
  // A whole class can share one address.
  const mayCreate = limiter(60, 3_600_000);
  const mayJoin = limiter(300, 3_600_000);
  const maySync = limiter(6000, 60_000);
  const recent = new Map<string, { at: number; found: Found }>();

  async function look(key: string, since: number, now: number): Promise<Found | null> {
    const r = recent.get(key);
    // Several copies of this server can run at once. One may remember an older version than the phone already has.
    if (r && now - r.at < FRESH_FOR && r.found.room.version >= since) return r.found;
    const found = await rooms.read(key);
    if (found) keep(key, found, now);
    else recent.delete(key);
    return found;
  }
  function keep(key: string, found: Found, now: number) {
    if (recent.size > 200) recent.clear();
    recent.set(key, { at: now, found });
  }

  /** Reads, changes and writes. If somebody else was faster it starts again from their copy. */
  async function change<T>(
    key: string,
    fn: (room: Room, now: number) => { room: Room | null; out: T },
  ): Promise<{ found: Found; out: T } | null> {
    for (let i = 0; i < TRIES; i++) {
      if (i) await new Promise((ok) => setTimeout(ok, 15 * i + Math.random() * 60));
      const now = clock();
      const found = await rooms.read(key);
      if (!found) return null;
      const { room, out } = fn(found.room, now);
      if (!room) return { found, out };
      const tag = await rooms.write(key, { ...room, touchedAt: now }, found.tag);
      if (tag) {
        const saved = { room: { ...room, touchedAt: now }, tag };
        keep(key, saved, now);
        return { found: saved, out };
      }
    }
    throw new Error('Too many phones changed this practice at the same moment');
  }

  const snapshot = (room: Room, since: number) => ({
    version: room.version,
    phones: room.phones,
    seededAt: room.seededAt,
    ...(room.version !== since && { state: room.state }),
  });
  const gone = () => reply(404, { error: 'gone' });

  async function answer(m: Message, ip: string): Promise<Response> {
    const now = clock();
    if (m.op === 'create') {
      if (!mayCreate(ip, now)) return reply(429, { error: 'slow' });
      await rooms.sweep(now - KEEP_DAYS * DAY).catch(() => undefined);
      const secret = randomBytes(16).toString('base64url');
      const room: Room = { version: 1, seededAt: now, phones: 1, state: pack(seedPharmacy(now)), applied: [], touchedAt: now };
      if (!(await rooms.write(sha(secret), room, null))) throw new Error('Could not start a practice');
      return reply(200, { room: secret, device: letter(1), ...snapshot(room, 0) });
    }

    const key = sha(m.room);
    if (m.op === 'end') {
      if (!mayJoin(ip, now)) return reply(429, { error: 'slow' });
      await rooms.remove(key);
      recent.delete(key);
      return reply(200, { ended: true });
    }
    if (m.op === 'join') {
      if (!mayJoin(ip, now)) return reply(429, { error: 'slow' });
      const done = await change(key, (room) => ({ room: { ...room, phones: room.phones + 1 }, out: letter(room.phones + 1) }));
      return done ? reply(200, { room: m.room, device: done.out, ...snapshot(done.found.room, 0) }) : gone();
    }

    if (!maySync(ip, now)) return reply(429, { error: 'slow' });
    if (!m.actions.length) {
      const found = await look(key, m.since, now);
      return found ? reply(200, { ...snapshot(found.room, m.since), verdicts: {} }) : gone();
    }

    const done = await change(key, (room, at) => {
      const verdicts: Record<string, { en: string; ru: string } | null> = {};
      let state = { ...room.state, queue: [] };
      let seededAt = room.seededAt;
      const applied = [...room.applied];
      let changed = false;
      for (const { action, stamp } of m.actions) {
        // Seen before: the first answer got lost on the way. Say yes again, do nothing.
        if (applied.includes(stamp.id)) {
          verdicts[stamp.id] = null;
          continue;
        }
        // The server's clock counts, because a phone's clock can be wrong. Only what was done offline keeps its own time, within reason.
        const when = stamp.offline ? Math.min(at, Math.max(stamp.at, at - 3 * DAY)) : at;
        try {
          state = { ...applyAction(state, action, stamp, true, when).state, queue: [] };
          if (action.type === 'reset') seededAt = when;
          applied.push(stamp.id);
          verdicts[stamp.id] = null;
          changed = true;
        } catch (e) {
          if (!(e instanceof StockError)) throw e;
          verdicts[stamp.id] = { en: e.say('en'), ru: e.say('ru') };
        }
      }
      return {
        room: changed ? { ...room, version: room.version + 1, seededAt, state: pack(state), applied: applied.slice(-400) } : null,
        out: verdicts,
      };
    });
    return done ? reply(200, { ...snapshot(done.found.room, m.since), verdicts: done.out }) : gone();
  }

  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return reply(405, { error: 'method' });
    const origin = request.headers.get('origin');
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host;
    if (origin && origin !== `https://${host}` && origin !== `http://${host}`) return reply(403, { error: 'origin' });
    const raw = await request.text();
    if (raw.length > BIGGEST) return reply(413, { error: 'size' });
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply(400, { error: 'format' });
    }
    const m = message.safeParse(body);
    if (!m.success) return reply(400, { error: 'format' });
    try {
      return await answer(m.data, request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local');
    } catch (e) {
      // The message only, never the content: it holds names and phone numbers.
      console.error('live:', m.data.op, (e as Error).message);
      return reply(503, { error: 'busy' });
    }
  };
}
