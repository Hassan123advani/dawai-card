import { sameSalt } from '../data/medicines';
import { STORES } from '../data/stores';
import { buyable, heldUnits, lineTotal } from './inventory';
import type { PharmacyState, StoreInfo } from './types';

export interface Need {
  medId: string;
  /** Tablets the patient still needs. */
  units: number;
}

export interface Swap {
  medId: string;
  units: number;
  total: number;
}

export interface BasketLine {
  medId: string;
  need: number;
  /** Tablets to pay for, after rounding up to full strips where the strip cannot be cut. */
  buy: number;
  inStock: number;
  ok: boolean;
  total: number;
  /** Same salt and strength at the same store. Needs a pharmacist's yes. */
  swaps: Swap[];
}

export interface BasketOffer {
  store: StoreInfo;
  km: number;
  lines: BasketLine[];
  have: number;
  complete: boolean;
  /** Cost of the lines in stock. Only comparable between complete offers. */
  total: number;
  updatedAt: number;
  /** Older than a day: patients should call first. */
  old: boolean;
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Prices the whole prescription at every store, from what the store last sent, minus what is kept aside for others. */
export function compareStores(
  needs: Need[],
  pharmacy: Pick<PharmacyState, 'published' | 'holds'>,
  from: { lat: number; lng: number },
  now: number,
): BasketOffer[] {
  return STORES.map((store) => {
    const feed = pharmacy.published[store.id];
    const listed = (medId: string) => {
      const i = feed?.items[medId];
      return i && { ...i, units: Math.max(0, i.units - heldUnits(pharmacy, store.id, medId, now)) };
    };
    const lines = needs.map((n): BasketLine => {
      const here = listed(n.medId);
      const buy = buyable(n.medId, n.units);
      const ok = Boolean(here && here.units >= buy);
      const swaps = ok
        ? []
        : sameSalt(n.medId).flatMap((m) => {
            const alt = listed(m.id);
            const units = buyable(m.id, n.units);
            return alt && alt.units >= units ? [{ medId: m.id, units, total: lineTotal(m.id, alt.stripPrice, units) }] : [];
          });
      return {
        medId: n.medId,
        need: n.units,
        buy,
        inStock: here?.units ?? 0,
        ok,
        total: ok ? lineTotal(n.medId, here!.stripPrice, buy) : 0,
        swaps,
      };
    });
    const have = lines.filter((l) => l.ok).length;
    return {
      store,
      km: distanceKm(from, store),
      lines,
      have,
      complete: have === lines.length && lines.length > 0,
      total: lines.reduce((s, l) => s + l.total, 0),
      updatedAt: feed?.at ?? 0,
      old: now - (feed?.at ?? 0) > 24 * 3_600_000,
    };
  });
}

export type SortBy = 'cheap' | 'near';

/** Stores with everything always come first. Half a prescription at a low price is not a bargain. */
export const sortOffers = (offers: BasketOffer[], by: SortBy) =>
  [...offers].sort((a, b) => b.have - a.have || (by === 'near' ? a.km - b.km : a.total - b.total) || a.km - b.km);

export const isOpen = (s: StoreInfo, now: number) => {
  if (s.opens === s.closes) return true;
  const h = new Date(now).getHours();
  return h >= s.opens && h < s.closes;
};
