import { med, medName } from '../data/medicines';
import { matchMedicine } from './match';
import { EMPTY_DOSE, perDay } from './schedule';
import type { DoseMap, Food } from './types';

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrWord {
  text: string;
  confidence: number;
  box: Box;
}

export interface OcrLine {
  text: string;
  confidence: number;
  box: Box;
  words: OcrWord[];
  /** The dose from a second, closer look, like "1+0+1". Always shown as "please check". */
  closer?: string;
}

/** How sure the reader is about one field. "unsure" also covers "not found". */
export type Sure = 'clear' | 'check' | 'unsure';

export interface ReadRow {
  /** Exactly what was read, before any matching. */
  raw: string;
  box: Box | null;
  medId: string | null;
  name: string;
  strength: string;
  dose: DoseMap;
  food: Food;
  asNeeded: boolean;
  days: number | null;
  sure: { name: Sure; dose: Sure; days: Sure };
  /** Other medicines with a close name, for "did you mean". */
  others: string[];
  /** The paper shows a strength that this brand is not listed in. */
  strengthClash: string | null;
}

const level = (n: number): Sure => (n >= 0.85 ? 'clear' : n >= 0.6 ? 'check' : 'unsure');
const worse = (a: Sure, b: Sure): Sure =>
  a === 'unsure' || b === 'unsure' ? 'unsure' : a === 'check' || b === 'check' ? 'check' : 'clear';

const PREFIX = /^[^a-z0-9]*(?:\d{1,2}\s*[.)]\s*)?(?:tab(?:let)?s?|cap(?:sule)?s?|syp|syrup|inj|susp)\b[.,:;]*\s*/i;
const STRENGTH = /(\d+(?:[.,]\d+)?)\s*(mg|mcg|ug|g|ml|iu)\b/i;
const N = '([0-3]|½|1\\/2|[oOQ]|[lI|\\]\\[])';
const JOIN = '\\s*[+\\-–xX×*]\\s*';
/**
 * The number must end here, and must not be the start of "3 days".
 * Without this, a half-read "1+0+ 3 days" would turn into three tablets at night.
 */
const END = '(?=\\s|$|[.,;)])(?!\\s*(?:days?|dys|din|d\\b|\\/\\s*7|weeks?|wks?|haft|months?|mahin|mg|ml))';
const DOSE4 = new RegExp(`(?:^|\\s)${N}${JOIN}${N}${JOIN}${N}${JOIN}${N}${END}`, 'i');
const DOSE3 = new RegExp(`(?:^|\\s)${N}${JOIN}${N}${JOIN}${N}${END}`, 'i');
/** A plus sign is often read as 4 or t: "1+0+1" becomes "14041" or "1t0t1". Accepted, but never as "clear". */
const DOSE_BLUR = new RegExp(`(?:^|\\s)([0-2oOlI|])\\s*[+4tf]\\s*([0-2oOlI|])\\s*[+4tf]\\s*([0-2oOlI|])${END}`);
/** The closer look sees digits only, so a gap may hide a word. Only an unbroken 1+0+1 counts. Returned in plain digits. */
export function tightDose(text: string): string | null {
  const m = /(?:^|\s)([0-3lI|\][/])\+([0-3lI|\][/])\+([0-3lI|\][/])(?=\s|$)/.exec(text.trim());
  return m && m.slice(1).map(digit).join('+');
}
/** The start of a dose that was not read to its end. It is never filled in for the person. */
const DOSE_CUT = /(?:^|\s)[0-3oOlI|]\s*\+(?:\s*[0-3oOlI|])?\s*\+?/;

/** An upright stroke is a handwritten 1. A ring is a 0. */
const digit = (s: string) => (s === '½' || s === '1/2' ? 0.5 : /[oOQ]/.test(s) ? 0 : /[lI|\][/]/.test(s) ? 1 : Number(s));

const WORDS: { re: RegExp; dose?: Partial<DoseMap>; sos?: boolean; sure: Sure }[] = [
  { re: /\b(?:s\.?o\.?s|p\.?r\.?n|if needed|when needed|zaroorat)\b/i, sos: true, sure: 'clear' },
  { re: /\b(?:q\.?i\.?d|q\.?d\.?s|4 times)\b/i, dose: { morning: 1, noon: 1, evening: 1, night: 1 }, sure: 'check' },
  { re: /\b(?:t\.?d\.?s|t\.?i\.?d|thrice|three times|3 times)\b/i, dose: { morning: 1, noon: 1, night: 1 }, sure: 'check' },
  { re: /\b(?:b\.?d|b\.?i\.?d|twice|two times|2 times)\b/i, dose: { morning: 1, night: 1 }, sure: 'check' },
  { re: /\b(?:h\.?s|at night|bed ?time|nocte|raat)\b/i, dose: { night: 1 }, sure: 'check' },
  { re: /\b(?:o\.?d|once daily|once a day|daily|subah)\b/i, dose: { morning: 1 }, sure: 'check' },
];

function readDose(text: string, closer = ''): { dose: DoseMap; asNeeded: boolean; sure: Sure; at: number } | null {
  const four = DOSE4.exec(text);
  if (four) {
    const [a, b, c, d] = four.slice(1).map(digit);
    return { dose: { morning: a, noon: b, evening: c, night: d }, asNeeded: false, sure: 'clear', at: four.index };
  }
  const three = DOSE3.exec(text);
  const blur = three ? null : DOSE_BLUR.exec(text);
  const hit = three ?? blur;
  // "1+0+ 3": tight, tight, then a gap. The last number probably belongs to the next words.
  const torn = three && /[0-9oOlI|]\+[0-9oOlI|]\+\s+\S/.test(three[0]);
  if (hit && !torn) {
    const [a, b, c] = hit.slice(1).map(digit);
    const guessed = hit.slice(1).some((s) => /[a-z|\][]/i.test(s));
    const dose = { morning: a, noon: b, evening: 0, night: c };
    return { dose, asNeeded: false, sure: blur || guessed ? 'check' : perDay(dose) ? 'clear' : 'unsure', at: hit.index };
  }
  const cut = DOSE_CUT.exec(text);
  const second = tightDose(closer);
  if (second) {
    const [a, b, c] = second.split('+').map(Number);
    const dose = { morning: a, noon: b, evening: 0, night: c };
    if (perDay(dose)) return { dose, asNeeded: false, sure: 'check', at: cut?.index ?? text.length };
  }
  if (cut) return { dose: { ...EMPTY_DOSE }, asNeeded: false, sure: 'unsure', at: cut.index };
  for (const w of WORDS) {
    const m = w.re.exec(text);
    if (m) return { dose: { ...EMPTY_DOSE, ...w.dose }, asNeeded: Boolean(w.sos), sure: w.sure, at: m.index };
  }
  return null;
}

function readDays(text: string): { days: number; sure: Sure } | null {
  const d = /(\d{1,3})\s*(?:\/\s*7\b|days?\b|din\b|dys\b)/i.exec(text);
  if (d) return { days: Number(d[1]), sure: Number(d[1]) >= 1 && Number(d[1]) <= 180 ? 'clear' : 'unsure' };
  const letter = /(?:^|\s)([sSlIoO\d]{1,2})\s*(?:days?\b|din\b)/.exec(text);
  if (letter) {
    // A 5 is often read as S, a 1 as l. Worth offering, but it must be checked.
    const n = Number(letter[1].replace(/s/gi, '5').replace(/[lI]/g, '1').replace(/o/gi, '0'));
    if (n >= 1) return { days: n, sure: 'check' };
  }
  const w = /(\d{1,2})\s*(?:\/\s*52\b|weeks?\b|wks?\b|hafta\b|haftay\b)/i.exec(text);
  if (w) return { days: Number(w[1]) * 7, sure: 'clear' };
  const m = /(\d{1,2})\s*(?:\/\s*12\b|months?\b|mahin[ae]\b)/i.exec(text);
  if (m) return { days: Number(m[1]) * 30, sure: 'clear' };
  return null;
}

function readFood(text: string): Food {
  if (/\b(?:before (?:meal|food|breakfast)s?|empty stomach|khal[ie] pait|khane se pehle|a\.?c)\b/i.test(text)) return 'before';
  if (/\b(?:after (?:meal|food|breakfast)s?|with (?:meal|food)s?|khane ke ba(?:a)?d|p\.?c)\b/i.test(text)) return 'after';
  return 'any';
}

/** Average reading confidence of the words that make up a piece of the line. */
function wordConfidence(line: OcrLine, piece: string) {
  const parts = piece.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = line.words.filter((w) => parts.includes(w.text.toLowerCase()));
  if (!hits.length) return line.confidence / 100;
  return hits.reduce((s, w) => s + w.confidence, 0) / hits.length / 100;
}

/** Turns one line of the paper into a medicine row, or null when the line is not a medicine. */
export function readLine(line: OcrLine): ReadRow | null {
  const text = line.text.replace(/\s+/g, ' ').trim();
  if (text.length < 4) return null;

  const hasPrefix = PREFIX.test(text);
  const body = text.replace(PREFIX, '').replace(/^[^a-z0-9]*(?:\d{1,2}\s*[.)]\s*)?/i, '');
  const strengthHit = STRENGTH.exec(body);
  const dose = readDose(body, line.closer);

  // The name is everything before the strength, or before the dose when no strength is written.
  const cut = Math.min(strengthHit?.index ?? Infinity, dose?.at ?? Infinity, body.length);
  let written = body
    .slice(0, cut)
    .replace(/[^a-z0-9\- ]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  let strength = strengthHit ? `${strengthHit[1].replace(',', '.')} ${strengthHit[2].toLowerCase().replace('ug', 'mcg')}` : null;

  // "Panadol 500  1+0+1": a bare number after the name is a strength, unless it belongs to the name (CaC-1000).
  const bare = /^(.*[a-z])\s+(\d{1,4})$/i.exec(written);
  if (!strength && bare && matchMedicine(written, null)[0].name < 0.9) {
    written = bare[1];
    strength = `${bare[2]} mg`;
  }
  if (!/[a-z]{3}/i.test(written)) return null;

  const matches = matchMedicine(written, strength);
  const best = matches[0];
  const looksLikeMedicine = hasPrefix || (dose && best.name >= 0.5) || (strengthHit && best.name >= 0.5) || best.name >= 0.88;
  if (!looksLikeMedicine) return null;

  const known = best.name >= 0.6;
  const rival = matches.find((m) => m.med.brand !== best.med.brand);
  let nameSure: Sure = 'unsure';
  if (known) {
    nameSure = worse(level(best.name), level(0.25 + wordConfidence(line, written) * 0.75));
    // Two brands almost equally close is exactly how look-alike mix-ups happen.
    if (rival && best.name - rival.name < 0.15) nameSure = worse(nameSure, 'check');
    if (best.strengthOk === null) nameSure = worse(nameSure, 'check');
    if (best.strengthOk === false) nameSure = 'unsure';
  }

  const days = readDays(body);
  return {
    raw: text,
    box: line.box,
    medId: known ? best.med.id : null,
    name: known ? best.med.brand : written,
    strength: known ? best.med.strength : (strength ?? ''),
    dose: dose?.dose ?? { ...EMPTY_DOSE },
    food: readFood(body),
    asNeeded: dose?.asNeeded ?? false,
    days: days?.days ?? null,
    sure: {
      name: nameSure,
      dose: dose ? worse(dose.sure, level(0.25 + (line.confidence / 100) * 0.75)) : 'unsure',
      days: days?.sure ?? 'unsure',
    },
    others: matches
      .filter((m) => m.med.id !== best.med.id && m.name >= 0.55)
      .slice(0, 3)
      .map((m) => m.med.id),
    strengthClash: known && best.strengthOk === false ? strength : null,
  };
}

export const readPrescription = (lines: OcrLine[]) => lines.map(readLine).filter((r): r is ReadRow => r !== null);

export const rowSure = (r: Pick<ReadRow, 'sure' | 'asNeeded'>): Sure =>
  r.asNeeded ? worse(r.sure.name, r.sure.dose) : worse(worse(r.sure.name, r.sure.dose), r.sure.days);

export const optionLabel = (id: string) => medName(med(id));
