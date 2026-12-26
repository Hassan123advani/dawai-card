import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Receipt } from '../../components/Receipt';
import { ReceiptActions } from '../../components/ReceiptActions';
import { Modal, Status } from '../../components/ui';
import { med, medName } from '../../data/medicines';
import { addDays, clock, dateKey, shortDate } from '../../lib/dates';
import { downloadCsv } from '../../lib/files';
import { maskPhone, rupees } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { useNow, useSlice } from '../../lib/state';
import type { Sale } from '../../lib/types';
import { CancelBill } from './Billing';

type Range = 'today' | 'week' | 'all';

export function Bills() {
  const { t } = useT();
  const { activeStore } = useSlice('settings');
  const { sales, customers } = useSlice('pharmacy');
  const now = useNow(60_000);
  const [range, setRange] = useState<Range>('today');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [count, setCount] = useState(30);
  const today = dateKey(now);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return sales.filter((x) => {
      if (x.storeId !== activeStore) return false;
      const d = dateKey(x.at);
      if (range === 'today' && d !== today) return false;
      if (range === 'week' && d < addDays(today, -6)) return false;
      if (!s) return true;
      const c = customers.find((k) => k.id === x.customerId);
      return `${x.no} ${c?.phone ?? ''} ${c?.name ?? ''} ${x.lines.map((l) => medName(med(l.medId))).join(' ')}`
        .toLowerCase()
        .includes(s.replace(/^(\d{4}) (\d+)$/, '$1$2'));
    });
  }, [sales, customers, activeStore, range, q, today]);
  const total = list.filter((x) => x.status === 'paid').reduce((n, x) => n + x.total, 0);
  const sale = sales.find((x) => x.id === open);
  const who = (s: Sale) => customers.find((c) => c.id === s.customerId);

  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>{t('Bills', 'Bills')}</h1>
          <p className="num">
            {list.length} {t(list.length === 1 ? 'bill' : 'bills', 'bill')}, {rupees(total)}
          </p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              `bills-${range}-${today}.csv`,
              ['Bill', 'Date', 'Time', 'Medicines', 'Subtotal', 'Discount', 'Total', 'Paid by', 'Customer phone', 'Status', 'Sample data'],
              list.map((x) => [
                x.no,
                dateKey(x.at),
                clock(x.at),
                x.lines.map((l) => `${medName(med(l.medId))} x${l.units}`).join('; '),
                x.subtotal,
                x.discount,
                x.total,
                x.payment,
                who(x)?.phone ?? '',
                x.status,
                x.sample ? 'yes' : 'no',
              ]),
            )
          }
        >
          <Download size={20} aria-hidden /> {t('Download for Excel', 'Excel ke liye download')}
        </button>
      </div>

      <div className="row">
        <div className="tabs" role="group" aria-label={t('Dates', 'Tareekh')}>
          {(
            [
              ['today', t('Today', 'Aaj')],
              ['week', t('Last 7 days', 'Pichlay 7 din')],
              ['all', t('All', 'Sab')],
            ] as [Range, string][]
          ).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={range === k} onClick={() => (setRange(k), setCount(30))}>
              {label}
            </button>
          ))}
        </div>
        <input
          className="input grow"
          style={{ minWidth: 'min(14rem, 100%)' }}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('Bill number, phone or medicine', 'Bill number, phone ya dawai')}
          aria-label={t('Search bills', 'Bill dhoondein')}
        />
      </div>

      <div className="sheet flush">
        {list.length ? (
          <table className="table stackable">
            <thead>
              <tr>
                <th>{t('Bill', 'Bill')}</th>
                <th>{t('Time', 'Waqt')}</th>
                <th>{t('Medicines', 'Dawaiyan')}</th>
                <th>{t('Customer', 'Customer')}</th>
                <th className="right">{t('Total', 'Total')}</th>
                <th>
                  <span className="sr">{t('Actions', 'Kaam')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, count).map((x) => {
                const c = who(x);
                return (
                  <tr key={x.id}>
                    <td className="lead">
                      <strong className="num">{x.no}</strong>{' '}
                      {x.status === 'cancelled' && <Status tone="bad">{t('Cancelled', 'Cancel')}</Status>}{' '}
                      {!x.synced && <Status tone="warn">{t('Waiting to send', 'Bhejna baqi')}</Status>}
                    </td>
                    <td data-label={t('Time', 'Waqt')} className="num nowrap">
                      {dateKey(x.at) === today ? clock(x.at) : `${shortDate(x.at)}, ${clock(x.at)}`}
                    </td>
                    <td data-label={t('Medicines', 'Dawaiyan')}>{x.lines.map((l) => med(l.medId).brand).join(', ')}</td>
                    <td data-label={t('Customer', 'Customer')} className="num">
                      {c ? c.name || maskPhone(c.phone) : '-'}
                    </td>
                    <td data-label={t('Total', 'Total')} className="right num strong">
                      {rupees(x.total)}
                    </td>
                    <td className="right">
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => setOpen(x.id)}
                        aria-label={t(`Open receipt ${x.no}`, `Receipt ${x.no} kholein`)}
                      >
                        {t('Receipt', 'Receipt')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="empty">
            {q
              ? t('No bill matches your search.', 'Is talash ka koi bill nahi.')
              : t(
                  'No bills here yet. New bills appear as soon as they are paid.',
                  'Abhi koi bill nahi. Naya bill payment ke baad yahan aata hai.',
                )}
          </p>
        )}
      </div>
      {list.length > count && (
        <button type="button" className="btn" onClick={() => setCount((n) => n + 50)}>
          {t(`Show more (${list.length - count} left)`, `Aur dikhayein (${list.length - count} baqi)`)}
        </button>
      )}

      {sale && (
        <Modal title={t(`Bill ${sale.no}`, `Bill ${sale.no}`)} onClose={() => setOpen(null)}>
          {sale.sample && <Status>{t('Sample bill, made up for practice', 'Sample bill, practice ke liye')}</Status>}
          <Receipt sale={sale} customer={who(sale)} />
          <ReceiptActions sale={sale} customer={who(sale)} />
          <CancelBill sale={sale} onDone={() => setOpen(null)} />
        </Modal>
      )}
    </main>
  );
}
