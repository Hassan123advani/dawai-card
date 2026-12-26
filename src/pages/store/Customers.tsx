import { Eye, EyeOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from '../../components/toast';
import { useAct } from '../../components/useAct';
import { Modal, Note, Status } from '../../components/ui';
import { med, medName } from '../../data/medicines';
import { clock, fullDate } from '../../lib/dates';
import { ago, cleanPhone, inStrips, maskPhone, prettyPhone, rupees } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { customerSales } from '../../lib/inventory';
import { act } from '../../lib/live';
import { useNow, useSlice } from '../../lib/state';

export function Customers() {
  const { t, lang } = useT();
  const { activeStore } = useSlice('settings');
  const pharmacy = useSlice('pharmacy');
  const now = useNow(60_000);
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const { busy, run } = useAct();

  const list = useMemo(() => {
    const digits = cleanPhone(q);
    const s = q.trim().toLowerCase();
    return pharmacy.customers
      .filter(
        (c) => c.storeId === activeStore && (!s || c.name.toLowerCase().includes(s) || (digits.length >= 3 && c.phone.includes(digits))),
      )
      .map((c) => {
        const visits = customerSales(pharmacy, c.id);
        return { c, visits, spent: visits.reduce((n, v) => n + v.total, 0), last: visits[0]?.at ?? c.createdAt };
      })
      .sort((a, b) => b.last - a.last);
  }, [pharmacy, activeStore, q]);
  const row = list.find((x) => x.c.id === open);

  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>{t('Customers', 'Customers')}</h1>
          <p>{t(`${list.length} people who gave a phone number`, `${list.length} log jinhon ne phone number diya`)}</p>
        </div>
        <button type="button" className="btn small" aria-pressed={shown} onClick={() => setShown((v) => !v)}>
          {shown ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}{' '}
          {shown ? t('Hide numbers', 'Number chupayein') : t('Show numbers', 'Number dikhayein')}
        </button>
      </div>
      <input
        className="input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('Name or phone number', 'Naam ya phone number')}
        aria-label={t('Search customers', 'Customer dhoondein')}
      />

      <div className="sheet flush">
        {list.length ? (
          <table className="table stackable">
            <thead>
              <tr>
                <th>{t('Customer', 'Customer')}</th>
                <th>{t('Type', 'Qism')}</th>
                <th>{t('Visits', 'Kitni dafa')}</th>
                <th>{t('Last visit', 'Aakhri dafa')}</th>
                <th className="right">{t('Total spent', 'Kul kharch')}</th>
                <th>
                  <span className="sr">{t('Actions', 'Kaam')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map(({ c, visits, spent, last }) => (
                <tr key={c.id}>
                  <td className="lead">
                    <strong>{c.name || t('No name', 'Naam nahi')}</strong>
                    <br />
                    <span className="num soft">{shown ? prettyPhone(c.phone) : maskPhone(c.phone)}</span>
                  </td>
                  <td data-label={t('Type', 'Qism')}>
                    {visits.length > 1 ? (
                      <Status tone="info">{t('Returning', 'Purana')}</Status>
                    ) : (
                      <Status tone="ok">{t('New', 'Naya')}</Status>
                    )}
                  </td>
                  <td data-label={t('Visits', 'Kitni dafa')} className="num">
                    {visits.length}
                  </td>
                  <td data-label={t('Last visit', 'Aakhri dafa')}>{ago(last, now, lang)}</td>
                  <td data-label={t('Total spent', 'Kul kharch')} className="right num">
                    {rupees(spent)}
                  </td>
                  <td className="right">
                    <button type="button" className="btn small" onClick={() => (setOpen(c.id), setSure(false))}>
                      {t('History', 'Tafseel')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="empty">
            {t(
              'No customer found. Numbers are saved when you write one on a bill.',
              'Koi customer nahi mila. Bill par number likhne se yahan save hota hai.',
            )}
          </p>
        )}
      </div>

      {row && (
        <Modal wide title={row.c.name || t('Customer', 'Customer')} onClose={() => setOpen(null)}>
          <p className="num">
            {shown ? prettyPhone(row.c.phone) : maskPhone(row.c.phone)}.{' '}
            {t(`${row.visits.length} visits, ${rupees(row.spent)} in total`, `${row.visits.length} dafa, kul ${rupees(row.spent)}`)}
          </p>
          {row.c.sample && <Status>{t('Sample customer, made up for practice', 'Sample customer, practice ke liye')}</Status>}
          <ul className="stack tight">
            {row.visits.map((v) => (
              <li key={v.id} className="note">
                <span className="grow">
                  <strong>
                    {fullDate(v.at)}, {clock(v.at)}
                  </strong>{' '}
                  <span className="small soft num">{v.no}</span>
                  <br />
                  {v.lines.map((l) => `${medName(med(l.medId))} (${inStrips(l.units, med(l.medId), lang)})`).join(', ')}
                </span>
                <span className="num strong">{rupees(v.total)}</span>
              </li>
            ))}
          </ul>
          {sure ? (
            <Note tone="bad">
              <strong>{t('Delete this name and number for good?', 'Yeh naam aur number hamesha ke liye mitayein?')}</strong>
              <span>
                {t('Old bills stay, but no longer show who bought them.', 'Purane bill rahenge, lekin kharidne wale ka naam nahi dikhega.')}
              </span>
              <span className="row">
                <button
                  type="button"
                  className="btn small danger"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await act({ type: 'forget', customerId: row.c.id });
                      setOpen(null);
                      toast(t('Customer details deleted', 'Customer ki maloomat mita di'));
                    })
                  }
                >
                  {t('Yes, delete', 'Haan, mitayein')}
                </button>
                <button type="button" className="btn small" onClick={() => setSure(false)}>
                  {t('Keep', 'Rehne dein')}
                </button>
              </span>
            </Note>
          ) : (
            <div>
              <button type="button" className="btn quiet danger small" onClick={() => setSure(true)}>
                {t("Delete this customer's details", 'Is customer ki maloomat mitayein')}
              </button>
            </div>
          )}
        </Modal>
      )}
    </main>
  );
}
