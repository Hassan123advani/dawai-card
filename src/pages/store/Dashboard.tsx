import { PackagePlus } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { SalesChart, type DaySales } from '../../components/SalesChart';
import { Status } from '../../components/ui';
import { med, medName } from '../../data/medicines';
import { dp } from '../../data/principles';
import { store } from '../../data/stores';
import { addDays, clock, dateKey, longDate, monthKey } from '../../lib/dates';
import { inStrips, rupees } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { health, holdActive } from '../../lib/inventory';
import { useNow, useSlice } from '../../lib/state';

export function Dashboard() {
  const { t, lang } = useT();
  const { activeStore } = useSlice('settings');
  const { sales, stock, holds } = useSlice('pharmacy');
  const now = useNow();
  const today = dateKey(now);

  const paid = useMemo(() => sales.filter((s) => s.storeId === activeStore && s.status === 'paid'), [sales, activeStore]);
  const days = useMemo((): DaySales[] => {
    const by = new Map<string, DaySales>();
    for (let i = 13; i >= 0; i--) by.set(addDays(today, -i), { date: addDays(today, -i), total: 0, bills: 0 });
    for (const s of paid) {
      const d = by.get(dateKey(s.at));
      if (d) ((d.total += s.total), d.bills++);
    }
    return [...by.values()];
  }, [paid, today]);
  const now14 = days[13];
  const yesterday = days[12];
  const month = paid.filter((s) => monthKey(s.at) === monthKey(now)).reduce((n, s) => n + s.total, 0);

  const checks = useMemo(() => (stock[activeStore] ?? []).map((i) => health(i, now)), [stock, activeStore, now]);
  const expired = checks.filter((h) => h.expired.length);
  const out = checks.filter((h) => h.out);
  const low = checks.filter((h) => h.low);
  const soon = checks.filter((h) => h.soon.length);
  const waiting = holds.filter((h) => h.storeId === activeStore && holdActive(h, now));

  const top = useMemo(() => {
    const week = addDays(today, -6);
    const sum = new Map<string, { units: number; total: number }>();
    for (const s of paid)
      if (dateKey(s.at) >= week)
        for (const l of s.lines) {
          const x = sum.get(l.medId) ?? { units: 0, total: 0 };
          sum.set(l.medId, { units: x.units + l.units, total: x.total + l.total });
        }
    return [...sum].sort((a, b) => b[1].total - a[1].total).slice(0, 5);
  }, [paid, today]);

  const names = (list: typeof checks) => {
    const n = list
      .slice(0, 3)
      .map((h) => medName(med(h.item.medId)))
      .join(', ');
    return list.length > 3 ? t(`${n} and ${list.length - 3} more`, `${n} aur ${list.length - 3} aur`) : n;
  };

  const alerts = [
    waiting.length && {
      tone: 'info' as const,
      label: t(`${waiting.length} ${waiting.length === 1 ? 'order' : 'orders'} waiting`, `${waiting.length} order intezar mein`),
      text: waiting
        .map((h) =>
          t(
            `${h.name || 'Customer'}, code ${h.code}, until ${clock(h.expiresAt)}`,
            `${h.name || 'Customer'}, code ${h.code}, ${clock(h.expiresAt)} tak`,
          ),
        )
        .join('. '),
      to: '/store/billing',
      act: t('Bill it', 'Bill banayein'),
    },
    expired.length && {
      tone: 'bad' as const,
      label: t(`${expired.length} expired`, `${expired.length} expire`),
      text: t(
        `${names(expired)}. Blocked from billing. Take them off the shelf.`,
        `${names(expired)}. Billing mein band hain. Shelf se hata dein.`,
      ),
      to: '/store/stock?show=expired',
      act: t('Remove', 'Hatayein'),
    },
    out.length && {
      tone: 'bad' as const,
      label: t(`${out.length} out of stock`, `${out.length} khatam`),
      text: names(out),
      to: '/store/stock?show=out',
      act: t('Restock', 'Stock mangwayein'),
    },
    low.length && {
      tone: 'warn' as const,
      label: t(`${low.length} running low`, `${low.length} kam`),
      text: names(low),
      to: '/store/stock?show=low',
      act: t('Restock', 'Stock mangwayein'),
    },
    soon.length && {
      tone: 'warn' as const,
      label: t(`${soon.length} expiring in 90 days`, `${soon.length} 90 din mein expire`),
      text: t(
        `${names(soon)}. Sell these first, or return them to the supplier.`,
        `${names(soon)}. Pehle yeh bechein, ya supplier ko wapas karein.`,
      ),
      to: '/store/stock?show=soon',
      act: t('See them', 'Dekhein'),
    },
  ].filter((x) => !!x);

  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>{store(activeStore).name}</h1>
          <p>{longDate(now)}</p>
        </div>
        <div className="row">
          <Link to="/store/stock?add=1" className="btn">
            <PackagePlus size={20} aria-hidden /> {t('Add new stock', 'Naya stock add karein')}
          </Link>
          <Link to="/store/billing" className="btn main">
            {t('New bill', 'Naya bill')}
          </Link>
        </div>
      </div>

      <dl className="figures" {...dp('hierarchy', "Today's sales is the largest number. The others support it.")}>
        <div>
          <dt>{t('Sales today', 'Aaj ki sale')}</dt>
          <dd className="num">{rupees(now14.total)}</dd>
          <dd className="small soft num" style={{ fontSize: 'var(--s)', fontWeight: 500, letterSpacing: 0 }}>
            {t(`Yesterday, full day: ${rupees(yesterday.total)}`, `Kal poore din: ${rupees(yesterday.total)}`)}
          </dd>
        </div>
        <div>
          <dt>{t('Bills today', 'Aaj ke bill')}</dt>
          <dd className="num">{now14.bills}</dd>
        </div>
        <div>
          <dt>{t('Average bill', 'Ausat bill')}</dt>
          <dd className="num">{now14.bills ? rupees(now14.total / now14.bills) : '-'}</dd>
        </div>
        <div>
          <dt>{t('This month', 'Is mahine')}</dt>
          <dd className="num">{rupees(month)}</dd>
        </div>
      </dl>

      <section className="sheet flush">
        <div className="sheet-head">
          <h2>{t('Needs your attention', 'Yeh dekhein')}</h2>
        </div>
        {alerts.length ? (
          <ul className="alert-list">
            {alerts.map((a) => (
              <li key={a.label} className="row">
                <Status tone={a.tone}>{a.label}</Status>
                <span className="grow" style={{ minWidth: 'min(14rem, 100%)' }}>
                  {a.text}
                </span>
                <Link to={a.to} className="btn small">
                  {a.act}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            {t('Nothing needs attention. Stock and dates are fine.', 'Sab theek hai. Stock aur tareekhein sahi hain.')}
          </p>
        )}
      </section>

      <div className="columns">
        <section className="sheet stack">
          <h2>{t('Sales per day', 'Rozana sale')}</h2>
          <p className="soft small">
            {t(
              'Last 14 days, in rupees. Days before you started are sample data.',
              'Pichlay 14 din, rupay mein. Aap ke shuru karne se pehle ke din sample data hain.',
            )}
          </p>
          <SalesChart days={days} />
        </section>
        <section className="sheet flush">
          <div className="sheet-head">
            <h2>{t('Sold most this week', 'Is hafte zyada biki')}</h2>
          </div>
          <ul className="alert-list">
            {top.map(([id, x]) => (
              <li key={id}>
                <span className="grow">
                  <strong>{medName(med(id))}</strong>
                  <br />
                  <span className="small soft">{inStrips(x.units, med(id), lang)}</span>
                </span>
                <span className="num strong">{rupees(x.total)}</span>
              </li>
            ))}
            {!top.length && <li>{t('No sales this week yet.', 'Is hafte abhi koi sale nahi.')}</li>}
          </ul>
        </section>
      </div>
    </main>
  );
}
