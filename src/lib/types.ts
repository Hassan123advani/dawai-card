import type { Action, Stamp } from './actions';
import type { SharedState } from './share';

export type Lang = 'en' | 'ru';

export type Slot = 'morning' | 'noon' | 'evening' | 'night';
export const SLOTS: Slot[] = ['morning', 'noon', 'evening', 'night'];

export type Food = 'before' | 'after' | 'any';
export type Form = 'tablet' | 'capsule';

/** One product in the shared medicine list. Quantities everywhere are single tablets or capsules. */
export interface Medicine {
  id: string;
  brand: string;
  strength: string;
  /** The salt. Two products with the same salt and strength are offered as alternatives. */
  generic: string;
  form: Form;
  /** Tablets in one strip. */
  strip: number;
  /** Can a store cut the strip and sell single tablets? */
  loose: boolean;
  /** Needs a doctor's prescription to be sold. */
  rx: boolean;
  /** What people usually call it for, in plain words. */
  use: { en: string; ru: string };
  aliases?: string[];
  barcode: string;
}

/* ---------- Patient ---------- */

export type DoseMap = Record<Slot, number>;

export interface MedEntry {
  id: string;
  rxId: string | null;
  /** null when the medicine is not in the shared list and was typed by hand. */
  medId: string | null;
  name: string;
  strength: string;
  dose: DoseMap;
  food: Food;
  /** Only when needed (SOS). No fixed times, no reminders. */
  asNeeded: boolean;
  /** Local date, YYYY-MM-DD. */
  startDate: string;
  /** First dose of the course. Earlier doses on the start date are not counted as missed. */
  startSlot: Slot;
  /** null means it goes on until the doctor stops it. */
  days: number | null;
  /** Tablets at home right now. */
  have: number;
  stopped: boolean;
  createdAt: number;
}

export interface Prescription {
  id: string;
  createdAt: number;
  source: 'photo' | 'sample' | 'typed';
  /** Small copy of the paper, kept on this device only. */
  image: string | null;
}

export interface DoseRecord {
  status: 'taken' | 'skipped';
  at: number;
  units: number;
}

export interface PatientState {
  name: string;
  phone: string;
  /** Orders placed from this phone, and whether their tablets were already added to the medicines at home. */
  orders: { id: string; received: boolean }[];
  prescriptions: Prescription[];
  meds: MedEntry[];
  /** Key: `${medEntryId}|${date}|${slot}` */
  doses: Record<string, DoseRecord>;
}

/* ---------- Medical store ---------- */

export interface StoreInfo {
  id: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  /** Hours in 24h time. Equal values mean open all day. */
  opens: number;
  closes: number;
  billPrefix: string;
}

export interface Batch {
  id: string;
  no: string;
  /** Last month the batch can be sold, YYYY-MM. */
  expiry: string;
  units: number;
}

export interface StockItem {
  medId: string;
  stripPrice: number;
  /** Warn when sellable tablets fall to this number. */
  lowAt: number;
  shelf: string;
  batches: Batch[];
}

export interface SaleLine {
  medId: string;
  units: number;
  unitPrice: number;
  total: number;
  batches: { batchId: string; no: string; units: number }[];
  /** Dose from the patient's prescription, printed on the receipt. */
  howTo?: { dose: DoseMap; food: Food; days: number | null };
}

export interface Sale {
  id: string;
  no: string;
  storeId: string;
  at: number;
  lines: SaleLine[];
  subtotal: number;
  discount: number;
  total: number;
  payment: 'cash' | 'card' | 'wallet';
  cashGiven: number | null;
  customerId: string | null;
  holdId: string | null;
  status: 'paid' | 'cancelled';
  cancelReason?: string;
  synced: boolean;
  sample: boolean;
}

export interface Customer {
  id: string;
  storeId: string;
  phone: string;
  name: string;
  createdAt: number;
  sample: boolean;
}

export type AuditKind = 'sale' | 'cancel' | 'restock' | 'count' | 'writeoff' | 'price' | 'hold' | 'customer' | 'undo';

export interface AuditEntry {
  id: string;
  storeId: string;
  at: number;
  kind: AuditKind;
  text: string;
  medId?: string;
  /** Change in tablets, when stock moved. */
  change?: number;
  reason?: string;
  sample: boolean;
}

export interface HoldItem {
  medId: string;
  units: number;
  /** Set when the patient asked for a same-salt swap. The store must check it before billing. */
  insteadOf?: string;
  howTo?: SaleLine['howTo'];
}

export interface Hold {
  id: string;
  code: string;
  storeId: string;
  name: string;
  phone: string;
  items: HoldItem[];
  createdAt: number;
  expiresAt: number;
  status: 'held' | 'collected' | 'cancelled';
  fromPrescription: boolean;
}

/** What patients can see. A copy, updated only when the store is online. */
export interface PublishedStock {
  at: number;
  items: Record<string, { units: number; stripPrice: number }>;
}

export interface QueueItem {
  id: string;
  storeId: string;
  at: number;
  text: string;
}

export interface PharmacyState {
  stock: Record<string, StockItem[]>;
  published: Record<string, PublishedStock>;
  sales: Sale[];
  customers: Customer[];
  audit: AuditEntry[];
  holds: Hold[];
  queue: QueueItem[];
  /** Key: store id, followed by the phone's letter in a shared practice. */
  billCounter: Record<string, number>;
  /** Per store: the shelf before the last change that can still be taken back. */
  lastChange?: Record<string, { id: string; stock: StockItem[]; holds: Hold[] }>;
}

/* ---------- Project file (assignment) ---------- */

export type Score = 1 | 2 | 3;

export interface FeedbackForm {
  id: string;
  product: string;
  date: string;
  place: string;
  user: string;
  task: string;
  scores: (Score | null)[];
  liked: string;
  confusing: string;
  change: string;
  consent: string;
  savedAt: number;
}

export type GridKey = 'worked' | 'improve' | 'questions' | 'ideas';

export interface ContributionForm {
  members: { name: string; stages: Record<string, string>; share: string; signature: string }[];
}

export interface ProjectState {
  feedback: FeedbackForm[];
  grid: Record<GridKey, string[]>;
  contribution: ContributionForm;
  checklist: Record<string, boolean>;
}

/* ---------- Settings ---------- */

export interface Settings {
  lang: Lang;
  bigText: boolean;
  slotTimes: Record<Slot, string>;
  sound: boolean;
  area: string;
  /** Set when the person shares their location. Kept on this device. */
  here: { lat: number; lng: number } | null;
  activeStore: string;
  /** Practice switch: behave as if the internet is down. */
  practiceOffline: boolean;
  demoNoteClosed: boolean;
}

/** Only set while this phone is connected to a shared practice. */
export interface LiveState {
  /** The secret from the link. Whoever has it can see and change this practice. */
  room: string;
  device: string;
  phones: number;
  version: number;
  seededAt: number;
  /** The newest state the server confirmed. */
  base: SharedState;
  /** Done on this phone, not yet confirmed by the server. Oldest first. */
  outbox: { action: Action; stamp: Stamp }[];
  /** The server's answers to the latest changes. null means accepted. */
  verdicts: Record<string, { en: string; ru: string } | null>;
}

export interface AppState {
  live: LiveState | null;
  settings: Settings;
  patient: PatientState;
  pharmacy: PharmacyState;
  project: ProjectState;
}
