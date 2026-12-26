import { seedPharmacy } from '../data/seed.js';
import type { PharmacyState } from './types';

/** What a shared practice keeps on the server. Sample bills never change, so every phone makes them itself from `seededAt`. */
export type SharedState = Omit<PharmacyState, 'queue'>;

/** Newest first, so cutting the end drops the oldest. Keeps one practice far below the database's size limit. */
const MOST_BILLS = 400;
const MOST_RECORDS = 700;

export function pack(s: PharmacyState): SharedState {
  const { queue: _waiting, ...rest } = s;
  return {
    ...rest,
    sales: s.sales.filter((x) => !x.sample).slice(0, MOST_BILLS),
    audit: s.audit.filter((x) => !x.sample).slice(0, MOST_RECORDS),
  };
}

let samples: { at: number; from: PharmacyState } | null = null;

export function unpack(part: SharedState, seededAt: number): PharmacyState {
  if (samples?.at !== seededAt) samples = { at: seededAt, from: seedPharmacy(seededAt) };
  const { sales, audit } = samples.from;
  const known = new Set(part.customers.map((c) => c.id));
  return {
    ...part,
    queue: [],
    // A customer whose details were deleted must not come back through the sample bills.
    sales: [...part.sales, ...sales.map((x) => (x.customerId && !known.has(x.customerId) ? { ...x, customerId: null } : x))],
    audit: [...part.audit, ...audit.filter((x) => x.sample)],
  };
}
