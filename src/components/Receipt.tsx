import { med, medName } from '../data/medicines';
import { store } from '../data/stores';
import { clock, fullDate } from '../lib/dates';
import { half, inStrips, maskPhone, rupees, rupeesEach } from '../lib/format';
import { PAID_BY } from '../lib/receiptFile';
import { notation } from '../lib/schedule';
import type { Customer, Sale } from '../lib/types';
import { doseInUrdu } from '../lib/urdu';

/** Keep in step with lib/receiptFile.ts, which draws the same receipt for the PDF. Printed in English like most till receipts, with the dose in Urdu where the bill came from a prescription. */
export function Receipt({ sale, customer }: { sale: Sale; customer: Customer | undefined }) {
  const s = store(sale.storeId);
  return (
    <div className="receipt">
      <h2>{s.name}</h2>
      <p className="mid">{s.address}</p>
      <p className="mid">Demo store, not a real shop</p>
      {sale.status === 'cancelled' && <p className="cancelled">Cancelled{sale.cancelReason ? `: ${sale.cancelReason}` : ''}</p>}
      <hr />
      <div className="pair">
        <span>Bill {sale.no}</span>
        <span>
          {fullDate(sale.at)}, {clock(sale.at)}
        </span>
      </div>
      {customer && (
        <div className="pair">
          <span>{customer.name || 'Customer'}</span>
          <span>{maskPhone(customer.phone)}</span>
        </div>
      )}
      <hr />
      {sale.lines.map((l, i) => {
        const m = med(l.medId);
        return (
          <div className="item" key={i}>
            <div className="pair">
              <strong>{medName(m)}</strong>
              <span>{rupees(l.total)}</span>
            </div>
            <div>
              {inStrips(l.units, m, 'en')}, {rupeesEach(l.unitPrice)} each
            </div>
            {l.batches.length > 0 && <div>Batch {l.batches.map((b) => b.no).join(', ')}</div>}
            {l.howTo && (
              <div className="howto">
                <strong>{notation(l.howTo.dose)}</strong>
                {l.howTo.days ? `, ${half(l.howTo.days)} days` : ''}
                <div className="ur" lang="ur">
                  {doseInUrdu(l.howTo.dose, l.howTo.food, m.form)}
                </div>
              </div>
            )}
          </div>
        );
      })}
      <hr />
      <div className="pair">
        <span>Subtotal</span>
        <span>{rupees(sale.subtotal)}</span>
      </div>
      {sale.discount > 0 && (
        <div className="pair">
          <span>Discount</span>
          <span>- {rupees(sale.discount)}</span>
        </div>
      )}
      <div className="pair grand">
        <span>Total</span>
        <span>{rupees(sale.total)}</span>
      </div>
      <div className="pair">
        <span>Paid by</span>
        <span>{PAID_BY[sale.payment]}</span>
      </div>
      {sale.cashGiven !== null && (
        <>
          <div className="pair">
            <span>Cash received</span>
            <span>{rupees(sale.cashGiven)}</span>
          </div>
          <div className="pair">
            <span>Change</span>
            <span>{rupees(sale.cashGiven - sale.total)}</span>
          </div>
        </>
      )}
      <hr />
      <p className="mid">Take medicines only as your doctor wrote. Ask the pharmacist if anything is unclear.</p>
    </div>
  );
}

export const receiptText = (sale: Sale) =>
  [
    `${store(sale.storeId).name}, bill ${sale.no}`,
    ...sale.lines.map((l) => `${medName(med(l.medId))}, ${inStrips(l.units, med(l.medId), 'en')}: ${rupees(l.total)}`),
    `Total: ${rupees(sale.total)}`,
  ].join('\n');
