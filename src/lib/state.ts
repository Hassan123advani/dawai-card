import { useEffect, useState, useSyncExternalStore } from 'react';
import { seedPharmacy } from '../data/seed';
import { flushQueue, undoChange } from './inventory';
import { LocalRepository, type Repository, type Slice } from './repository';
import type { AppState, ContributionForm, PatientState, ProjectState, Settings } from './types';

const repo: Repository = new LocalRepository();

export const DEFAULT_SETTINGS: Settings = {
  lang: 'en',
  bigText: false,
  slotTimes: { morning: '08:00', noon: '14:00', evening: '18:00', night: '21:00' },
  sound: true,
  area: 'Gulshan-e-Iqbal',
  here: null,
  activeStore: 's1',
  practiceOffline: false,
  demoNoteClosed: false,
};

const EMPTY_PATIENT: PatientState = { name: '', phone: '', prescriptions: [], meds: [], doses: {} };

export const STAGES = ['Empathise', 'Define', 'Ideate', 'Prototype', 'Test'];

export const emptyContribution = (): ContributionForm => ({
  members: [0, 1, 2].map(() => ({ name: '', stages: Object.fromEntries(STAGES.map((s) => [s, ''])), share: '', signature: '' })),
});

/** The project file starts empty on purpose. The assignment gives 0 for invented evidence. */
const emptyProject = (): ProjectState => ({
  feedback: [],
  grid: { worked: [], improve: [], questions: [], ideas: [] },
  contribution: emptyContribution(),
  checklist: {},
});

function loadAll(): AppState {
  let pharmacy = repo.load('pharmacy');
  if (!pharmacy) {
    pharmacy = seedPharmacy(Date.now());
    repo.save('pharmacy', pharmacy);
  }
  return {
    settings: { ...DEFAULT_SETTINGS, ...repo.load('settings') },
    patient: { ...EMPTY_PATIENT, ...repo.load('patient') },
    pharmacy,
    project: { ...emptyProject(), ...repo.load('project') },
  };
}

let state = loadAll();
const listeners = new Set<() => void>();
const storageFull = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const getState = () => state;

export function update<K extends Slice>(slice: K, fn: (current: AppState[K]) => AppState[K]) {
  const next = fn(state[slice]);
  if (next === state[slice]) return;
  state = { ...state, [slice]: next };
  if (!repo.save(slice, next)) storageFull.forEach((l) => l());
  emit();
}

/**
 * Makes a change and returns its undo.
 * If anything else changed in the meantime the undo does nothing and returns false, so it can never erase newer work.
 */
export function undoable<K extends Slice>(
  slice: K,
  change: (current: AppState[K]) => AppState[K],
  restore = (before: AppState[K], _after: AppState[K]) => before,
) {
  const before = state[slice];
  update(slice, change);
  const after = state[slice];
  return () => {
    if (state[slice] !== after) return false;
    update(slice, () => restore(before, after));
    return true;
  };
}

/** The same for stock: the undo is written in the record, and patients see the corrected number. */
export const changeStock = (storeId: string, change: (p: AppState['pharmacy']) => AppState['pharmacy']) =>
  undoable('pharmacy', change, (before, after) => undoChange(before, after, storeId, ctx()));

export const onStorageFull = (l: () => void) => {
  storageFull.add(l);
  return () => {
    storageFull.delete(l);
  };
};

/** Another tab changed something: a bill at the store, a hold by the patient. Show it here too. */
repo.watch((slice) => {
  const fresh = repo.load(slice);
  if (!fresh) return;
  state = { ...state, [slice]: fresh };
  emit();
});

export const useSlice = <K extends Slice>(slice: K): AppState[K] => useSyncExternalStore(subscribe, () => state[slice]);

export const setSettings = (patch: Partial<Settings>) => update('settings', (s) => ({ ...s, ...patch }));

export function resetDemo() {
  update('pharmacy', () => seedPharmacy(Date.now()));
  setSettings({ demoNoteClosed: false, practiceOffline: false });
}

export function clearPatient() {
  update('patient', () => EMPTY_PATIENT);
}

/* ---------- Online or not ---------- */

const watchNet = (l: () => void) => {
  window.addEventListener('online', l);
  window.addEventListener('offline', l);
  return () => {
    window.removeEventListener('online', l);
    window.removeEventListener('offline', l);
  };
};

export const useOnline = () => {
  const net = useSyncExternalStore(watchNet, () => navigator.onLine);
  const practice = useSlice('settings').practiceOffline;
  return net && !practice;
};

export const isOnline = () => navigator.onLine && !state.settings.practiceOffline;

/** What every stock change needs to know: the time, and whether patients can be told right away. */
export const ctx = () => ({ now: Date.now(), online: isOnline() });

/** Sends waiting changes as soon as the connection is back. Returns how many were sent. */
export function sendWaiting(): number {
  const waiting = state.pharmacy.queue.length;
  if (waiting && isOnline()) update('pharmacy', (p) => flushQueue(p, Date.now()));
  return waiting;
}

/* ---------- Clock ---------- */

/** Re-renders on a slow tick, so "due now" and "2 minutes ago" stay true without a refresh. */
export function useNow(every = 20_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, every);
    document.addEventListener('visibilitychange', tick);
    const stop = subscribe(tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      stop();
    };
  }, [every]);
  return now;
}
