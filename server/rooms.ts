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
  /** Deletes a few practices nobody used since `before`. */
  sweep(before: number): Promise<void>;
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
      for (const [key, r] of rooms) if ((JSON.parse(r.data) as Room).touchedAt < before) rooms.delete(key);
    },
  };
}
