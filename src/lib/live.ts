import { seedPharmacy } from '../data/seed';
import { applyAction, type Action } from './actions';
import { holdActive, StockError } from './inventory';
import { unpack } from './share';
import { getState, isOnline, setCutOff, subscribe, update } from './state';
import type { Hold, LiveState, PharmacyState, Sale } from './types';

/**
 * Connects several phones to one practice.
 * Every change shows on this phone at once, goes to the server, and comes back confirmed or refused.
 * Without a connection it waits in the outbox, in order.
 */

const PATIENCE = 9000;

/** 80 random bits as letters and digits. Works on every address, also without https. */
const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => b.toString(16).padStart(2, '0')).join('');

export type LiveEvent = { type: 'sent'; count: number } | { type: 'refused'; reason: { en: string; ru: string } } | { type: 'gone' };
const watchers = new Set<(e: LiveEvent) => void>();
export const onLiveEvent = (l: (e: LiveEvent) => void) => {
  watchers.add(l);
  return () => {
    watchers.delete(l);
  };
};
const tell = (e: LiveEvent) => watchers.forEach((l) => l(e));

/** When the server last answered. Shown to people, not saved. */
let heard = 0;
export const lastHeard = () => heard;

/* ---------- Talking to the server ---------- */

type Answer = Pick<LiveState, 'version' | 'phones' | 'seededAt'> & { state?: LiveState['base']; verdicts?: LiveState['verdicts'] };

const post = (body: unknown) =>
  fetch('/api/live', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(PATIENCE),
  });

/** What this phone shows: the confirmed state, plus its own changes that are still on the way. */
function project(live: LiveState): PharmacyState {
  let s = unpack(live.base, live.seededAt);
  for (const { action, stamp } of live.outbox) {
    try {
      s = applyAction(s, action, stamp, !stamp.offline).state;
    } catch {
      // It no longer fits what others did. The server decides, and the person is told.
    }
  }
  return s;
}

async function exchange(): Promise<void> {
  const live = getState().live;
  if (!live || !navigator.onLine || getState().settings.practiceOffline) return;
  const sending = live.outbox.slice(0, 40);
  let answer: Answer;
  try {
    const r = await post({ op: 'sync', room: live.room, since: live.version, actions: sending });
    if (r.status === 404) {
      forget();
      return tell({ type: 'gone' });
    }
    if (r.status === 400 && sending.length) {
      // The server does not understand one of these, usually right after a new release. Keeping them would block everything after them.
      const reason = { en: 'A change could not be saved. Open the page again', ru: 'Ek tabdeeli save nahi ho saki. Panna dobara kholein' };
      answer = { ...live, verdicts: Object.fromEntries(sending.map((p) => [p.stamp.id, reason])) };
    } else if (!r.ok) throw new Error(String(r.status));
    else answer = (await r.json()) as Answer;
  } catch {
    return setCutOff(true);
  }
  setCutOff(false);
  heard = Date.now();

  const now = getState().live;
  if (now?.room !== live.room) return;
  // An answer that was overtaken by a newer one. A phone never goes back in time.
  if (answer.version < now.version) return;
  const verdicts = answer.verdicts ?? {};
  const news = answer.version !== now.version;
  if (news || answer.phones !== now.phones || sending.length) {
    update(
      'live',
      (l) =>
        l && {
          ...l,
          version: answer.version,
          phones: answer.phones,
          seededAt: answer.seededAt,
          base: answer.state ?? l.base,
          outbox: l.outbox.filter((p) => !(p.stamp.id in verdicts)),
          verdicts: Object.fromEntries([...Object.entries(l.verdicts), ...Object.entries(verdicts)].slice(-60)),
        },
    );
    if (news || sending.length) update('pharmacy', () => project(getState().live!));
  }

  const late = sending.filter((p) => p.stamp.offline);
  const accepted = late.filter((p) => verdicts[p.stamp.id] === null).length;
  if (accepted) tell({ type: 'sent', count: accepted });
  for (const p of late) {
    const reason = verdicts[p.stamp.id];
    if (reason) tell({ type: 'refused', reason });
  }
  if ((getState().live?.outbox.length ?? 0) > 0 && Object.keys(verdicts).length) return exchange();
}

let running: Promise<void> | null = null;
let wanted = false;
/** One conversation at a time, also between two tabs of the same browser. */
export function sync(): Promise<void> {
  if (running) {
    wanted = true;
    return running.then(() => (wanted ? sync() : undefined));
  }
  wanted = false;
  const locks = navigator.locks as LockManager | undefined;
  running = (locks ? locks.request('nuskha-live', exchange) : exchange()).finally(() => {
    running = null;
  });
  return running;
}

/* ---------- Joining and leaving ---------- */

async function enter(body: { op: 'create' } | { op: 'join'; room: string }): Promise<'ok' | 'gone' | 'busy' | 'slow'> {
  try {
    const r = await post(body);
    if (r.status === 404 || r.status === 400) return 'gone';
    if (r.status === 429) return 'slow';
    if (!r.ok) return 'busy';
    const a = (await r.json()) as Answer & { room: string; device: string; state: LiveState['base'] };
    setCutOff(false);
    heard = Date.now();
    update('live', () => ({
      room: a.room,
      device: a.device,
      phones: a.phones,
      version: a.version,
      seededAt: a.seededAt,
      base: a.state,
      outbox: [],
      verdicts: {},
    }));
    update('pharmacy', () => project(getState().live!));
    return 'ok';
  } catch {
    return 'busy';
  }
}
export const startPractice = () => enter({ op: 'create' });
export const joinPractice = (room: string) => enter({ op: 'join', room });

/** Back to this phone's own practice stores, fresh. */
function forget() {
  update('live', () => null);
  update('pharmacy', () => seedPharmacy(Date.now()));
}
export const leavePractice = forget;

/** Deletes the shared practice from the server, for everyone. */
export async function endPractice(): Promise<boolean> {
  const live = getState().live;
  if (!live) return true;
  try {
    if (!(await post({ op: 'end', room: live.room })).ok) return false;
  } catch {
    return false;
  }
  forget();
  return true;
}

/** The secret sits after the # sign. Browsers never send that part to any server, so it stays out of logs. */
export const inviteLink = (room: string) => `${location.origin}/join#${room}`;
export const roomFrom = (hash: string) => /^#([A-Za-z0-9_-]{22})$/.exec(hash)?.[1] ?? null;

/* ---------- Doing something ---------- */

export interface Done {
  id: string;
  sale?: Sale;
  hold?: Hold;
}

/** Waits until the server has answered this change. */
function answered(mine: LiveState['outbox'][number]): Promise<{ en: string; ru: string } | null | 'waiting'> {
  const { id } = mine.stamp;
  return new Promise((resolve) => {
    const finish = (v: { en: string; ru: string } | null | 'waiting') => {
      stop();
      window.clearTimeout(timer);
      resolve(v);
    };
    const look = () => {
      const live = getState().live;
      if (!live) finish(null);
      else if (id in live.verdicts) finish(live.verdicts[id]);
      // Two tabs saved at the same moment and the other one won. Put it back. Sending it twice is harmless.
      else if (!live.outbox.some((p) => p.stamp.id === id)) update('live', (l) => l && { ...l, outbox: [...l.outbox, mine] });
    };
    const stop = subscribe(look);
    const timer = window.setTimeout(() => finish('waiting'), PATIENCE + 1000);
    // No answer at all: do not keep the customer waiting for the full time.
    void sync().then(() => !isOnline() && finish('waiting'));
  });
}

/** An order whose answer never came. The store may have it, so asking again uses the same id and cannot place it twice. */
let unsure: { asked: string; id: string } | null = null;

/** Written down before the order leaves, so its tablets are counted at home even if the answer gets lost. */
const remember = (hold?: Hold) =>
  hold &&
  update('patient', (p) =>
    p.orders.some((o) => o.id === hold.id) ? p : { ...p, orders: [...p.orders, { id: hold.id, received: false }] },
  );

/** The one way to change anything at a store. Throws a StockError, in both languages, when it cannot be done. */
export async function act(action: Action): Promise<Done> {
  const { live, pharmacy } = getState();
  if (!live) {
    const id = newId();
    const r = applyAction(pharmacy, action, { id, at: Date.now(), device: '' }, isOnline());
    remember(r.hold);
    update('pharmacy', () => r.state);
    return { id, sale: r.sale, hold: r.hold };
  }

  const online = isOnline();
  const needsServer = action.type === 'hold' || action.type === 'reset';
  const noLine = () =>
    new StockError(
      'The stores cannot be reached right now. Try again when the internet is back',
      'Abhi stores se rabta nahi ho raha. Internet wapas aane par dobara try karein',
    );
  if (!online && needsServer) throw noLine();
  const asked = JSON.stringify(action);
  const before = unsure?.asked === asked ? unsure.id : null;
  const arrived = before ? pharmacy.holds.find((h) => h.id.startsWith(`h-${before}-`)) : undefined;
  if (before && arrived && holdActive(arrived, Date.now())) return { id: before, hold: arrived };
  const id = before && !arrived ? before : newId();

  const stamp = { id, at: Date.now(), device: live.device };
  // Checked against what this phone knows first, so a mistake is caught without asking the server.
  const here = applyAction(pharmacy, action, stamp, online);
  remember(here.hold);
  const mine = { action, stamp: online ? stamp : { ...stamp, offline: true } };
  update('live', (l) => l && { ...l, outbox: [...l.outbox, mine] });
  update('pharmacy', () => here.state);
  if (!online) return { id, sale: here.sale, hold: here.hold };

  const verdict = await answered(mine);
  if (verdict === 'waiting') {
    if (needsServer) {
      unsure = { asked, id };
      update('live', (l) => l && { ...l, outbox: l.outbox.filter((p) => p.stamp.id !== id) });
      update('pharmacy', () => project(getState().live!));
      throw noLine();
    }
    // The connection broke in the middle. From here on it counts as done offline, and is sent later.
    update(
      'live',
      (l) => l && { ...l, outbox: l.outbox.map((p) => (p.stamp.id === id ? { ...p, stamp: { ...p.stamp, offline: true } } : p)) },
    );
    const state = getState().live;
    if (state) update('pharmacy', () => project(state));
    return { id, sale: here.sale, hold: here.hold };
  }
  if (verdict) throw new StockError(verdict.en, verdict.ru);
  const now = getState().pharmacy;
  return {
    id,
    sale: now.sales.find((x) => x.id === here.sale?.id) ?? here.sale,
    hold: now.holds.find((x) => x.id === here.hold?.id) ?? here.hold,
  };
}

/** Does it, and returns the way back. The undo is refused once anything else happened in that store. */
export async function actWithUndo(storeId: string, action: Action): Promise<() => Promise<Done>> {
  const { id } = await act(action);
  return () => act({ type: 'undo', storeId, changeId: id });
}

/* ---------- Listening ---------- */

/** Asks for news: every 2 seconds while someone is using the phone, slower when it lies still, not at all when hidden. */
export function listen(): () => void {
  let timer = 0;
  let touched = Date.now();
  let version = getState().live?.version;
  let stopped = false;
  const again = () => {
    window.clearTimeout(timer);
    if (stopped) return;
    const idle = Date.now() - touched;
    timer = window.setTimeout(ask, idle < 120_000 ? 2000 : idle < 900_000 ? 5000 : 30_000);
  };
  const ask = async () => {
    if (!document.hidden || getState().live?.outbox.length) await sync().catch(() => undefined);
    if (getState().live?.version !== version) {
      version = getState().live?.version;
      touched = Date.now();
    }
    again();
  };
  const now = () => void ask();
  const touch = () => (touched = Date.now());
  const back = () => !document.hidden && now();
  document.addEventListener('visibilitychange', back);
  window.addEventListener('online', now);
  window.addEventListener('pointerdown', touch);
  window.addEventListener('keydown', touch);
  now();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', back);
    window.removeEventListener('online', now);
    window.removeEventListener('pointerdown', touch);
    window.removeEventListener('keydown', touch);
  };
}
