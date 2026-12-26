import { MEDICINES, medName } from '../data/medicines';
import type { Medicine } from './types';

/** Letters a reader (human or machine) mixes up on paper. These cost less than a random mistake. */
const LOOKALIKE = ['il1|tj!', 'o0qdc', 'nmhru', 'uvwy', 'ceo', 'gqy9', 'sz5', 'b86', 'rn', 'ft', 'pf', 'a4'];
const alike = (x: string, y: string) => LOOKALIKE.some((g) => g.includes(x) && g.includes(y));

/** Edit distance where look-alike letters count half. */
export function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = a[i - 1] === b[j - 1] ? 0 : alike(a[i - 1], b[j - 1]) ? 0.5 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + swap);
    }
    prev = row;
  }
  return prev[b.length];
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export const similarity = (a: string, b: string) => {
  const x = plain(a);
  const y = plain(b);
  if (!x || !y) return 0;
  return 1 - distance(x, y) / Math.max(x.length, y.length);
};

const digits = (s: string) => s.match(/\d+(?:\.\d+)?/)?.[0];

export interface Match {
  med: Medicine;
  /** 0 to 1. How close the written name is. */
  name: number;
  /** true: strength agrees. false: disagrees. null: no strength was written. */
  strengthOk: boolean | null;
  score: number;
}

/** Best medicines for a written name, closest first. */
export function matchMedicine(written: string, strength: string | null, limit = 4): Match[] {
  const words = written.split(/\s+/).filter(Boolean);
  const tries = [words.slice(0, 1).join(' '), words.slice(0, 2).join(' '), words.slice(0, 3).join(' ')].filter(Boolean);
  const want = strength ? digits(strength) : undefined;
  return MEDICINES.map((m): Match => {
    const names = [m.brand, ...(m.aliases ?? [])];
    const name = Math.max(...names.flatMap((n) => tries.map((t) => similarity(t, n))));
    const have = digits(m.strength);
    const strengthOk = !want || !have ? null : want === have;
    return { med: m, name, strengthOk, score: name + (strengthOk === true ? 0.12 : strengthOk === false ? -0.12 : 0) };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Search box: brand, salt, use or barcode. Finds "panadl" too. */
export function searchMedicines(q: string, limit = 8): Medicine[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  if (/^\d{13}$/.test(s)) return MEDICINES.filter((m) => m.barcode === s);
  const scored = MEDICINES.map((m) => {
    const name = medName(m).toLowerCase();
    const extra = `${m.generic} ${m.use.en} ${m.use.ru} ${(m.aliases ?? []).join(' ')}`.toLowerCase();
    let score = 0;
    if (name.startsWith(s)) score = 4;
    else if (name.includes(s)) score = 3;
    else if (extra.includes(s)) score = 2;
    else if (s.length >= 4) {
      const close = Math.max(similarity(s, m.brand), similarity(s, medName(m)));
      if (close >= 0.68) score = close;
    }
    return { m, score };
  });
  return scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.m.brand.localeCompare(b.m.brand))
    .slice(0, limit)
    .map((x) => x.m);
}
