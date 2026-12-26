import type { AppState } from './types';

export type Slice = keyof AppState;

/**
 * Where this phone keeps its data. The app only talks to this interface, so another kind of storage
 * means one more class like LocalRepository. Sharing a practice with other phones is in live.ts.
 */
export interface Repository {
  load<K extends Slice>(slice: K): AppState[K] | null;
  /** Returns false when the data could not be kept (storage full or blocked). */
  save<K extends Slice>(slice: K, data: AppState[K]): boolean;
  /** Calls back when another tab changes a slice. */
  watch(onChange: (slice: Slice) => void): () => void;
  clear(slice: Slice): void;
}

const PREFIX = 'nuskha:v1:';

export class LocalRepository implements Repository {
  load<K extends Slice>(slice: K): AppState[K] | null {
    try {
      const raw = localStorage.getItem(PREFIX + slice);
      return raw ? (JSON.parse(raw) as AppState[K]) : null;
    } catch {
      return null;
    }
  }

  save<K extends Slice>(slice: K, data: AppState[K]): boolean {
    try {
      localStorage.setItem(PREFIX + slice, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  watch(onChange: (slice: Slice) => void) {
    const listen = (e: StorageEvent) => {
      if (e.key?.startsWith(PREFIX)) onChange(e.key.slice(PREFIX.length) as Slice);
    };
    window.addEventListener('storage', listen);
    return () => window.removeEventListener('storage', listen);
  }

  clear(slice: Slice) {
    try {
      localStorage.removeItem(PREFIX + slice);
    } catch {
      /* nothing was kept, so nothing to clear */
    }
  }
}
