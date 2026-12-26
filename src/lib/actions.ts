import { seedPharmacy } from '../data/seed.js';
import {
  cancelHold,
  cancelSale,
  changePrice,
  completeSale,
  createHold,
  forgetCustomer,
  restock,
  saveCount,
  undoChange,
  writeOff,
  type CountRow,
  type HoldInput,
  type RestockInput,
  type SaleInput,
} from './inventory.js';
import type { Hold, PharmacyState, Sale } from './types';

/**
 * Everything anyone can do to the stores, as plain data.
 * One phone applies it on its own. In a shared practice the same action is also sent to the server,
 * which runs this same function on the shared copy.
 */
export type Action =
  | { type: 'sale'; input: SaleInput }
  | { type: 'cancelSale'; saleId: string; reason: string }
  | { type: 'hold'; input: HoldInput }
  | { type: 'cancelHold'; holdId: string }
  | { type: 'restock'; input: RestockInput }
  | { type: 'writeOff'; storeId: string; medId: string; batchId: string; reason: string }
  | { type: 'count'; storeId: string; rows: CountRow[] }
  | { type: 'price'; storeId: string; medId: string; stripPrice: number; lowAt: number }
  | { type: 'forget'; customerId: string }
  | { type: 'undo'; storeId: string; changeId: string }
  | { type: 'reset' };

/** Who did it and when. The id makes a repeated message harmless: it is applied once. */
export interface Stamp {
  id: string;
  at: number;
  /** Letter of the phone in a shared practice, empty on a single phone. */
  device: string;
  /** Done while this phone had no connection. */
  offline?: boolean;
}

export interface Result {
  state: PharmacyState;
  sale?: Sale;
  hold?: Hold;
}

export function applyAction(s: PharmacyState, a: Action, stamp: Stamp, online: boolean, now = stamp.at): Result {
  const ctx = { now, online, id: stamp.id, device: stamp.device, settled: stamp.offline };
  switch (a.type) {
    case 'sale':
      return completeSale(s, a.input, ctx);
    case 'cancelSale':
      return { state: cancelSale(s, a.saleId, a.reason, ctx) };
    case 'hold':
      return createHold(s, a.input, ctx);
    case 'cancelHold':
      return { state: cancelHold(s, a.holdId, ctx) };
    case 'restock':
      return { state: restock(s, a.input, ctx) };
    case 'writeOff':
      return { state: writeOff(s, a.storeId, a.medId, a.batchId, a.reason, ctx) };
    case 'count':
      return { state: saveCount(s, a.storeId, a.rows, ctx) };
    case 'price':
      return { state: changePrice(s, a.storeId, a.medId, a.stripPrice, a.lowAt, ctx) };
    case 'forget':
      return { state: forgetCustomer(s, a.customerId, ctx) };
    case 'undo':
      return { state: undoChange(s, a.storeId, a.changeId, ctx) };
    case 'reset':
      return { state: seedPharmacy(now) };
  }
}
