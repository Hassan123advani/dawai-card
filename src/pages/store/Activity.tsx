import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Note, Status, type Tone } from '../../components/ui';
import { med, medName } from '../../data/medicines';
import { clock, dateKey, shortDate } from '../../lib/dates';
import { downloadCsv } from '../../lib/files';
import { useT } from '../../lib/i18n';
import { useNow, useSlice } from '../../lib/state';
import type { AuditKind } from '../../lib/types';

export function Activity() {
  const { t } = useT();
  const { activeStore } = useSlice('settings');
  const { audit, queue } = useSlice('pharmacy');
  const now = useNow(60_000);
  const [kind, setKind] = useState<AuditKind | 'all'>('all');
  const [count, setCount] = useState(40);

  const KIND: Record<AuditKind, { tone: Tone; text: string }> = {
    sale: { tone: 'ok', text: t('Sold', 'Biki') },
    cancel: { tone: 'warn', text: t('Bill cancelled', 'Bill cancel') },
    restock: { tone: 'info', text: t('Stock added', 'Stock aaya') },
    count: { tone: 'warn', text: t('Counted', 'Ginti') },
    writeoff: { tone: 'bad', text: t('Removed', 'Hataya') },
    price: { tone: 'plain', text: t('Price changed', 'Qeemat badli') },
    hold: { tone: 'info', text: t('Patient order', 'Mareez ka order') },
    customer: { tone: 'plain', text: t('Customer', 'Customer') },
    undo: { tone: 'plain', text: t('Taken back', 'Wapas liya') },
  };

  const mine = useMemo(() => audit.filter((a) => a.storeId === activeStore), [audit, activeStore]);
  const list = kind === 'all' ? mine : mine.filter((a) => a.kind === kind);
  const kinds = (Object.keys(KIND) as AuditKind[]).filter((k) => mine.some((a) => a.kind === k));
  const waiting = queue.filter((q) => q.storeId === activeStore);

  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>{t('Activity', 'Record')}</h1>
          <p>
            {t(
              'Every change to stock and price. Nothing here can be edited or deleted.',
              'Stock aur qeemat ki har tabdeeli. Yahan kuch badla ya mitaya nahi ja sakta.',
            )}
          </p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              `activity-${dateKey(now)}.csv`,
              ['Date', 'Time', 'What', 'Medicine', 'Change in tablets', 'Details', 'Reason', 'Sample data'],
              mine.map((a) => [
                dateKey(a.at),
                clock(a.at),
                a.kind,
                a.medId ? medName(med(a.medId)) : '',
                a.change ?? '',
                a.text,
                a.reason ?? '',
                a.sample ? 'yes' : 'no',
              ]),
            )
          }
        >
          <Download size={20} aria-hidden /> {t('Download for Excel', 'Excel ke liye download')}
        </button>
      </div>

      {waiting.length > 0 && (
        <Note tone="warn">
          <strong>{t(`${waiting.length} waiting for the internet`, `${waiting.length} internet ke intezar mein`)}</strong>
          <span>{waiting.map((w) => `${w.text}, ${clock(w.at)}`).join('. ')}</span>
        </Note>
      )}

      <div className="tabs" role="group" aria-label={t('Show', 'Dikhayein')}>
        <button type="button" aria-pressed={kind === 'all'} onClick={() => setKind('all')}>
          {t('All', 'Sab')}
        </button>
        {kinds.map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
            {KIND[k].text}
          </button>
        ))}
      </div>

      <div className="sheet flush">
        <table className="table stackable">
          <thead>
            <tr>
              <th>{t('When', 'Kab')}</th>
              <th>{t('What', 'Kya')}</th>
              <th>{t('Medicine', 'Dawai')}</th>
              <th className="right">{t('Tablets', 'Goliyan')}</th>
              <th>{t('Details', 'Tafseel')}</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, count).map((a) => (
              <tr key={a.id}>
                <td data-label={t('When', 'Kab')} className="num nowrap">
                  {shortDate(a.at)}, {clock(a.at)}
                </td>
                <td data-label={t('What', 'Kya')}>
                  <Status tone={KIND[a.kind].tone}>{KIND[a.kind].text}</Status>
                </td>
                <td className="lead strong">{a.medId ? medName(med(a.medId)) : '-'}</td>
                <td data-label={t('Tablets', 'Goliyan')} className="right num strong">
                  {a.change ? `${a.change > 0 ? '+' : ''}${a.change}` : '-'}
                </td>
                <td data-label={t('Details', 'Tafseel')}>
                  {a.text}
                  {a.reason && `. ${t('Reason', 'Wajah')}: ${a.reason}`}
                  {a.sample && <span className="soft"> ({t('sample', 'sample')})</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > count && (
        <button type="button" className="btn" onClick={() => setCount((n) => n + 50)}>
          {t('Show more', 'Aur dikhayein')}
        </button>
      )}
    </main>
  );
}
