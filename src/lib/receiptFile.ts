import { med, medName } from '../data/medicines';
import { store } from '../data/stores';
import { clock, fullDate } from './dates';
import { inStrips, maskPhone, rupees, rupeesEach } from './format';
import { pictureToPdf } from './pdf';
import { notation } from './schedule';
import type { Customer, Sale } from './types';
import { doseInUrdu } from './urdu';

const W = 320;
const PAD = 16;
const SCALE = 3;
const LATIN = '"Atkinson Hyperlegible Next Variable", Arial, sans-serif';
const URDU = '"Noto Nastaliq Urdu", serif';

export const PAID_BY = { cash: 'Cash', card: 'Card', wallet: 'Mobile wallet' } as const;

/** Draws the same receipt as components/Receipt.tsx. Runs twice: once to measure the height, once to draw. */
function paint(x: CanvasRenderingContext2D, sale: Sale, customer: Customer | undefined, draw: boolean): number {
  const s = store(sale.storeId);
  let y = PAD;
  const font = (size: number, weight = 400) => `${weight} ${size}px ${LATIN}`;

  const wrap = (text: string, max: number) => {
    const out: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (x.measureText(next).width > max && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    return [...out, line];
  };
  const text = (value: string, size = 13, opts: { weight?: number; align?: 'left' | 'center'; indent?: number } = {}) => {
    x.font = font(size, opts.weight);
    x.textAlign = opts.align ?? 'left';
    x.direction = 'ltr';
    const indent = opts.indent ?? 0;
    for (const line of wrap(value, W - PAD * 2 - indent)) {
      y += size * 1.3;
      if (draw) x.fillText(line, opts.align === 'center' ? W / 2 : PAD + indent, y);
    }
  };
  const pair = (left: string, right: string, size = 13, weight = 400) => {
    x.font = font(size, weight);
    x.direction = 'ltr';
    const room = W - PAD * 2 - x.measureText(right).width - 10;
    x.textAlign = 'left';
    wrap(left, room).forEach((line, i) => {
      y += size * 1.3;
      if (!draw) return;
      x.textAlign = 'left';
      x.fillText(line, PAD, y);
      if (i === 0) {
        x.textAlign = 'right';
        x.fillText(right, W - PAD, y);
      }
    });
  };
  const rule = () => {
    y += 10;
    if (draw) {
      x.setLineDash([4, 3]);
      x.beginPath();
      x.moveTo(PAD, y);
      x.lineTo(W - PAD, y);
      x.stroke();
      x.setLineDash([]);
    }
    y += 2;
  };

  text(s.name, 17, { weight: 700, align: 'center' });
  text(s.address, 12, { align: 'center' });
  text('Demo store, not a real shop', 12, { align: 'center' });
  if (sale.status === 'cancelled')
    text(`Cancelled${sale.cancelReason ? `: ${sale.cancelReason}` : ''}`, 13, { weight: 700, align: 'center' });
  rule();
  pair(`Bill ${sale.no}`, `${fullDate(sale.at)}, ${clock(sale.at)}`, 12);
  if (customer) pair(customer.name || 'Customer', maskPhone(customer.phone), 12);
  rule();
  for (const l of sale.lines) {
    const m = med(l.medId);
    y += 4;
    pair(medName(m), rupees(l.total), 14, 700);
    text(`${inStrips(l.units, m, 'en')}, ${rupeesEach(l.unitPrice)} each`, 12);
    if (l.batches.length) text(`Batch ${l.batches.map((b) => b.no).join(', ')}`, 12);
    if (l.howTo) {
      const top = y + 5;
      text(`${notation(l.howTo.dose)}${l.howTo.days ? `, ${l.howTo.days} days` : ''}`, 13, { weight: 700, indent: 10 });
      x.font = `400 13px ${URDU}`;
      x.textAlign = 'right';
      x.direction = 'rtl';
      for (const line of wrap(doseInUrdu(l.howTo.dose, l.howTo.food, m.form), W - PAD * 2 - 14)) {
        y += 27;
        if (draw) x.fillText(line, W - PAD, y);
      }
      y += 8;
      if (draw) x.fillRect(PAD, top, 2.5, y - top);
    }
  }
  rule();
  pair('Subtotal', rupees(sale.subtotal));
  if (sale.discount) pair('Discount', `- ${rupees(sale.discount)}`);
  pair('Total', rupees(sale.total), 18, 700);
  pair('Paid by', PAID_BY[sale.payment]);
  if (sale.cashGiven !== null) {
    pair('Cash received', rupees(sale.cashGiven));
    pair('Change', rupees(sale.cashGiven - sale.total));
  }
  rule();
  text('Take medicines only as your doctor wrote. Ask the pharmacist if anything is unclear.', 12, { align: 'center' });
  return y + PAD;
}

export async function receiptPdf(sale: Sale, customer: Customer | undefined): Promise<File> {
  await Promise.all([document.fonts.load(`700 14px ${LATIN}`, 'Bill'), document.fonts.load(`400 13px ${URDU}`, 'صبح')]);
  const c = document.createElement('canvas');
  let x = c.getContext('2d')!;
  const height = Math.ceil(paint(x, sale, customer, false));
  c.width = W * SCALE;
  c.height = height * SCALE;
  x = c.getContext('2d')!;
  x.scale(SCALE, SCALE);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, W, height);
  x.fillStyle = '#000';
  x.strokeStyle = '#000';
  paint(x, sale, customer, true);
  return new File([pictureToPdf(c, 80, `Receipt ${sale.no}`)], `Receipt ${sale.no}.pdf`, { type: 'application/pdf' });
}
