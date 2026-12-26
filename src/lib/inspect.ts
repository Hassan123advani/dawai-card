import { useSyncExternalStore } from 'react';
import type { PrincipleKey } from '../data/principles';

/** Is the design principles overlay on, and is one principle picked? Kept for this tab only. */
interface Inspect {
  on: boolean;
  only: PrincipleKey | null;
}

const KEY = 'nuskha:inspector';
let state: Inspect = { on: typeof sessionStorage !== 'undefined' && sessionStorage.getItem(KEY) === '1', only: null };
const listeners = new Set<() => void>();

export function setInspect(patch: Partial<Inspect>) {
  state = { ...state, ...patch };
  sessionStorage.setItem(KEY, state.on ? '1' : '0');
  listeners.forEach((l) => l());
}

export const useInspect = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => state,
  );
