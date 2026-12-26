import { ArrowLeft, Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from '../../components/toast';
import { useAct } from '../../components/useAct';
import { Note, Status } from '../../components/ui';
import { med, medName } from '../../data/medicines';
import { inStrips } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { sellable } from '../../lib/inventory';
import { actWithUndo } from '../../lib/live';
import { useSlice } from '../../lib/state';

const REASONS = [
  { en: 'Damaged or broken', ru: 'Toot gayi ya kharab' },
  { en: 'Missing', ru: 'Ghayab hai' },
  { en: 'Sold without a bill', ru: 'Bill ke baghair biki' },
  { en: 'Found extra', ru: 'Zyada mili' },
  { en: 'Earlier counting mistake', ru: 'Pichli ginti ki ghalti' },
];

/** Shelf by shelf, in the order a person walks past them. Empty rows are left alone. */
export function Count() {
  const { t, lang } = useT();
  const { activeStore } = useSlice('settings');
  const { stock } = useSlice('pharmacy');
  const go = useNavigate();
  const [counts, setCounts] = useState<Record<string, { text: string; seen: number }>>({});
  const { busy, run } = useAct();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const now = Date.now();
  const items = useMemo(
    () =>
      [...(stock[activeStore] ?? [])].sort(
        (a, b) => a.shelf.localeCompare(b.shelf) || med(a.medId).brand.localeCompare(med(b.medId).brand),
      ),
    [stock, activeStore],
  );

  const rows = items
    .filter((i) => counts[i.medId]?.text)
    .map((i) => {
      const { text, seen } = counts[i.medId];
      return { medId: i.medId, counted: Number(text), seen, diff: Number(text) - seen, reason: reasons[i.medId] ?? '' };
    });
  const different = rows.filter((r) => r.diff);
  const missing = different.filter((r) => !r.reason);

  const save = () => {
    setTried(true);
    if (!rows.length) return toast(t('Count at least one medicine', 'Kam az kam ek dawai ginein'), { tone: 'bad' });
    if (missing.length) {
      document.getElementById(`c-${missing[0].medId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return toast(t('Choose a reason for each difference', 'Har farq ki wajah chunein'), { tone: 'bad' });
    }
    void run(async () => {
      const undo = await actWithUndo(activeStore, {
        type: 'count',
        storeId: activeStore,
        rows: rows.map(({ medId, counted, seen, reason }) => ({ medId, counted, seen, reason })),
      });
      toast(t(`Count saved. ${different.length} corrected`, `Ginti save. ${different.length} theek ki`), { undo });
      go('/store/stock');
    });
  };

  return (
    <main id="main" className="page">
      <div>
        <Link to="/store/stock" className="btn quiet small">
          <ArrowLeft size={18} aria-hidden /> {t('Stock', 'Stock')}
        </Link>
        <h1>{t('Month-end count', 'Mahine ki ginti')}</h1>
        <p className="soft">
          {t(
            'Count single tablets on the shelf and write the number. Leave a row empty to skip it. Do not count expired batches.',
            'Shelf par goliyan gin kar number likhein. Jo row chhorni ho khali rehne dein. Expire batch na ginein.',
          )}
        </p>
      </div>

      <div className="sheet flush">
        <table className="table stackable">
          <thead>
            <tr>
              <th>{t('Shelf', 'Shelf')}</th>
              <th>{t('Medicine', 'Dawai')}</th>
              <th>{t('System says', 'System ke mutabiq')}</th>
              <th>{t('You counted', 'Aap ne gini')}</th>
              <th>{t('Difference', 'Farq')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => {
              const m = med(i.medId);
              const system = sellable(i, now);
              const r = rows.find((x) => x.medId === i.medId);
              return (
                <tr key={i.medId} className="count-row" id={`c-${i.medId}`}>
                  <td data-label={t('Shelf', 'Shelf')} className="strong">
                    {i.shelf}
                  </td>
                  <td className="lead strong">{medName(m)}</td>
                  <td data-label={t('System says', 'System ke mutabiq')} className="num">
                    {system} <span className="small soft">({inStrips(system, m, lang)})</span>
                  </td>
                  <td data-label={t('You counted', 'Aap ne gini')}>
                    <input
                      className="input num"
                      inputMode="numeric"
                      aria-label={t(`${medName(m)}, counted tablets`, `${medName(m)}, gini hui goliyan`)}
                      value={counts[i.medId]?.text ?? ''}
                      onChange={(e) => {
                        const text = e.target.value.replace(/\D/g, '').slice(0, 5);
                        // Another counter may sell while this shelf is being counted. The number seen at the start is the one to compare with.
                        setCounts({ ...counts, [i.medId]: { text, seen: counts[i.medId]?.text ? counts[i.medId].seen : system } });
                      }}
                    />
                  </td>
                  <td data-label={t('Difference', 'Farq')}>
                    {!r ? (
                      <span className="soft">-</span>
                    ) : !r.diff ? (
                      <Status tone="ok">{t('Matches', 'Barabar')}</Status>
                    ) : (
                      <span className="row tight">
                        <Status tone={r.diff < 0 ? 'bad' : 'warn'}>
                          {r.diff > 0 ? '+' : ''}
                          {r.diff}
                        </Status>
                        <select
                          className="input"
                          style={{ width: 'auto' }}
                          aria-label={t(`Reason, ${medName(m)}`, `Wajah, ${medName(m)}`)}
                          aria-invalid={tried && !r.reason}
                          value={r.reason}
                          onChange={(e) => setReasons({ ...reasons, [i.medId]: e.target.value })}
                        >
                          <option value="">{t('Choose a reason', 'Wajah chunein')}</option>
                          {REASONS.map((x) => (
                            <option key={x.en} value={x.en}>
                              {x[lang]}
                            </option>
                          ))}
                        </select>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Note>
        <span>
          {t(
            'Every correction is written in the record with its reason, so the owner can see what changed and why.',
            'Har tabdeeli wajah ke sath record mein likhi jati hai, taake malik dekh sake ke kya badla aur kyun.',
          )}
        </span>
      </Note>
      <div className="sheet row between" style={{ position: 'sticky', bottom: '0.75rem', zIndex: 5 }}>
        <span className="strong num" role="status">
          {t(`${rows.length} counted, ${different.length} different`, `${rows.length} gini, ${different.length} mein farq`)}
        </span>
        <button type="button" className={`btn ${rows.length ? 'main' : ''}`} onClick={save} aria-disabled={busy}>
          <Check size={20} aria-hidden /> {t('Save the count', 'Ginti save karein')}
        </button>
      </div>
    </main>
  );
}
