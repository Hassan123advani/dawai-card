import { gunzipSync, gzipSync } from 'node:zlib';
import type { Room, RoomStore } from './rooms.js';

interface Env {
  FIREBASE_API_KEY: string;
  FIREBASE_PROJECT_ID: string;
  FIREBASE_USER: string;
  FIREBASE_PASSWORD: string;
}

const TIMEOUT = 6000;

/** The database from this server's settings, or null when they are missing. */
export function roomsFromSettings(): RoomStore | null {
  const { FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_USER, FIREBASE_PASSWORD } = process.env;
  return FIREBASE_API_KEY && FIREBASE_PROJECT_ID && FIREBASE_USER && FIREBASE_PASSWORD
    ? firestoreRooms({ FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_USER, FIREBASE_PASSWORD })
    : null;
}

/**
 * Keeps each shared practice as one Firestore document, through Google's plain web addresses (no extra library).
 * The database rules let in only this one server account. Phones never talk to the database themselves.
 */
export function firestoreRooms(env: Env): RoomStore {
  const root = `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
  const base = `https://firestore.googleapis.com/v1/${root}`;
  const nameOf = (key: string) => `${root}/rooms/${key}`;

  let token: { value: string; until: number } | null = null;
  async function signIn(): Promise<string> {
    if (token && token.until > Date.now()) return token.value;
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${env.FIREBASE_API_KEY}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: env.FIREBASE_USER, password: env.FIREBASE_PASSWORD, returnSecureToken: true }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!r.ok) throw new Error(`Database sign-in failed (${r.status})`);
    const a = (await r.json()) as { idToken: string; expiresIn: string };
    token = { value: a.idToken, until: Date.now() + (Number(a.expiresIn) - 300) * 1000 };
    return token.value;
  }

  async function call(path: string, body?: unknown): Promise<{ status: number; json: unknown }> {
    const send = async () =>
      fetch(base + path, {
        method: body ? 'POST' : 'GET',
        headers: { authorization: `Bearer ${await signIn()}`, 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT),
      });
    let r = await send();
    if (r.status === 401) {
      token = null;
      r = await send();
    }
    return { status: r.status, json: await r.json() };
  }

  const pack = (room: Room) => ({
    data: { bytesValue: gzipSync(JSON.stringify(room)).toString('base64') },
    touchedAt: { integerValue: String(room.touchedAt) },
  });

  return {
    async read(key) {
      const { status, json } = await call(`/rooms/${key}`);
      if (status === 404) return null;
      if (status !== 200) throw new Error(`Database read failed (${status})`);
      const doc = json as { fields: { data: { bytesValue: string } }; updateTime: string };
      return { room: JSON.parse(gunzipSync(Buffer.from(doc.fields.data.bytesValue, 'base64')).toString()) as Room, tag: doc.updateTime };
    },
    async write(key, room, tag) {
      const { status, json } = await call(':commit', {
        writes: [{ update: { name: nameOf(key), fields: pack(room) }, currentDocument: tag ? { updateTime: tag } : { exists: false } }],
      });
      if (status === 200) return (json as { writeResults: { updateTime: string }[] }).writeResults[0].updateTime;
      // Somebody else wrote first (or the document is gone). The caller reads again and retries.
      if (status === 400 || status === 404 || status === 409) return null;
      throw new Error(`Database write failed (${status})`);
    },
    async remove(key) {
      const { status } = await call(':commit', { writes: [{ delete: nameOf(key) }] });
      if (status !== 200) throw new Error(`Database delete failed (${status})`);
    },
    async sweep(before) {
      const { status, json } = await call(':runQuery', {
        structuredQuery: {
          from: [{ collectionId: 'rooms' }],
          select: { fields: [{ fieldPath: 'touchedAt' }] },
          where: { fieldFilter: { field: { fieldPath: 'touchedAt' }, op: 'LESS_THAN', value: { integerValue: String(before) } } },
          limit: 100,
        },
      });
      if (status !== 200) throw new Error(`Database search failed (${status})`);
      const names = (json as { document?: { name: string } }[]).flatMap((x) => (x.document ? [x.document.name] : []));
      if (names.length) {
        const deleted = await call(':commit', { writes: names.map((name) => ({ delete: name })) });
        if (deleted.status !== 200) throw new Error(`Database delete failed (${deleted.status})`);
      }
      return names.length;
    },
  };
}
