import type { SharedState } from '../src/lib/share.js';

export interface Room {
  /** Goes up by one with every change. Phones ask "anything after version 12?". */
  version: number;
  seededAt: number;
  phones: number;
  state: SharedState;
  /** Ids of the last changes, so a message that arrives twice is applied once. Saved together with the state. */
  applied: string[];
  touchedAt: number;
}

export interface Found {
  room: Room;
  /** Changes whenever the stored copy changes. */
  tag: string;
}

/** Where shared practices are kept. `key` is already a hash of the secret in the link. */
export interface RoomStore {
  read(key: string): Promise<Found | null>;
  /** With a tag: writes only if nobody else wrote since that tag was read. Without: only if the key is new. Returns the new tag, or null. */
  write(key: string, room: Room, tag: string | null): Promise<string | null>;
  remove(key: string): Promise<void>;
  /** Deletes up to 100 practices nobody used since `before`. Returns how many. */
  sweep(before: number): Promise<number>;
}

/** For tests and for running on one computer. Everything is gone when the program stops. */
export function memoryRooms(): RoomStore {
  const rooms = new Map<string, { data: string; tag: string }>();
  let n = 0;
  return {
    async read(key) {
      const r = rooms.get(key);
      return r ? { room: JSON.parse(r.data) as Room, tag: r.tag } : null;
    },
    async write(key, room, tag) {
      if ((rooms.get(key)?.tag ?? null) !== tag) return null;
      const next = String(++n);
      rooms.set(key, { data: JSON.stringify(room), tag: next });
      return next;
    },
    async remove(key) {
      rooms.delete(key);
    },
    async sweep(before) {
      const old = [...rooms].filter(([, r]) => (JSON.parse(r.data) as Room).touchedAt < before);
      for (const [key] of old) rooms.delete(key);
      return old.length;
    },
  };
}
