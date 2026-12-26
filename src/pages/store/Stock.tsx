import { ClipboardCheck, Download, PackagePlus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MedicineSearch } from '../../components/MedicineSearch';
import { toast } from '../../components/toast';
import { Field, Modal, Note, Status, Stepper, type Tone } from '../../components/ui';
import { findMed, med, medName } from '../../data/medicines';
import { dp } from '../../data/principles';
import { dateKey, daysToExpiry, monthLabel } from '../../lib/dates';
import { downloadCsv } from '../../lib/files';
import { inStrips, rupees } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { changePrice, health, heldUnits, isExpired, restock, StockError, stockItem, writeOff, type ItemHealth } from '../../lib/inventory';
import { searchMedicines } from '../../lib/match';
import { changeStock, ctx, getState, useNow, useSlice } from '../../lib/state';
import type { PharmacyState } from '../../lib/types';

type Show = 'all' | 'low' | 'out' | 'soon' | 'expired';

export function Stock() {
  const { t, lang } = useT();
  const { activeStore } = useSlice('settings');
  const pharmacy = useSlice('pharmacy');
  const now = useNow(60_000);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | true | null>(params.get('add') ? true : null);
  const show = (params.get('show') as Show) ?? 'all';

  const all = useMemo(
    () =>
      (pharmacy.stock[activeStore] ?? [])
        .map((i) => health(i, now))
        .sort((a, b) => med(a.item.medId).brand.localeCompare(med(b.item.medId).brand)),
    [pharmacy.stock, activeStore, now],
  );
  const test: Record<Show, (h: ItemHealth) => boolean> = {
    all: () => true,
    low: (h) => h.low,
    out: (h) => h.out,
    soon: (h) => h.soon.length > 0,
    expired: (h) => h.expired.length > 0,
  };
  const found = q.trim() ? new Set(searchMedicines(q, 40).map((m) => m.id)) : null;
  const list = all.filter((h) => test[show](h) && (!found || found.has(h.item.medId)));
  const value = all.reduce((n, h) => n + (h.sellable / med(h.item.medId).strip) * h.item.stripPrice, 0);

  const tabs: [Show, string][] = [
    ['all', t('All', 'Sab')],
    ['low', t('Running low', 'Kam')],
    ['out', t('Out of stock', 'Khatam')],
    ['soon', t('Expiring soon', 'Jald expire')],
    ['expired', t('Expired', 'Expire')],
  ];

  const state = (h: ItemHealth): { tone: Tone; text: string }[] => {
    const out: { tone: Tone; text: string }[] = [];
    if (h.expired.length) out.push({ tone: 'bad', text: t('Expired batch', 'Expire batch') });
    if (h.out) out.push({ tone: 'bad', text: t('Out of stock', 'Khatam hai') });
    if (h.low) out.push({ tone: 'warn', text: t('Running low', 'Kam hai') });
    if (h.soon.length)
      out.push({
        tone: 'warn',
        text: t(`Expires in ${daysToExpiry(h.soon[0].expiry, now)} days`, `${daysToExpiry(h.soon[0].expiry, now)} din mein expire`),
      });
    return out.length ? out : [{ tone: 'ok', text: t('Good', 'Theek') }];
  };

  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>{t('Stock', 'Stock')}</h1>
          <p className="num">{t(`${all.length} medicines, worth ${rupees(value)}`, `${all.length} dawaiyan, maliyat ${rupees(value)}`)}</p>
        </div>
        <div className="row">
          <Link to="/store/stock/count" className="btn">
            <ClipboardCheck size={20} aria-hidden /> {t('Month-end count', 'Mahine ki ginti')}
          </Link>
          <button type="button" className="btn main" onClick={() => setAdding(true)}>
            <PackagePlus size={20} aria-hidden /> {t('Add new stock', 'Naya stock add karein')}
          </button>
        </div>
      </div>

      <div className="row">
        <div className="tabs" role="group" aria-label={t('Show', 'Dikhayein')}>
          {tabs.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={show === k}
              onClick={() => setParams(k === 'all' ? {} : { show: k }, { replace: true })}
            >
              {label} <span className="num">{all.filter(test[k]).length}</span>
            </button>
          ))}
        </div>
        <input
          className="input grow"
          style={{ minWidth: '14rem' }}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('Search name, salt or barcode', 'Naam, salt ya barcode')}
          aria-label={t('Search stock', 'Stock mein dhoondein')}
        />
      </div>

      <div
        className="sheet flush"
        {...dp('consistency', 'Green is fine, amber is check, red is stop. Patients see the same colours with the same words.')}
      >
        {list.length ? (
          <table className="table stackable">
            <thead>
              <tr>
                <th>{t('Medicine', 'Dawai')}</th>
                <th>{t('Can be sold', 'Bech sakte hain')}</th>
                <th>{t('Next expiry', 'Agli expiry')}</th>
                <th className="right">{t('Strip price', 'Patta qeemat')}</th>
                <th>{t('Shelf', 'Shelf')}</th>
                <th>{t('Condition', 'Haalat')}</th>
                <th>
                  <span className="sr">{t('Actions', 'Kaam')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((h) => {
                const m = med(h.item.medId);
                const next = h.item.batches.find((b) => b.units > 0 && !isExpired(b, now));
                return (
                  <tr key={m.id}>
                    <td className="lead">
                      <strong>{medName(m)}</strong>
                      <br />
                      <span className="small soft">{m.generic}</span>
                    </td>
                    <td data-label={t('Can be sold', 'Bech sakte hain')} className="num">
                      {h.sellable ? inStrips(h.sellable, m, lang) : '0'}
                    </td>
                    <td data-label={t('Next expiry', 'Agli expiry')} className="num nowrap">
                      {next ? monthLabel(next.expiry) : '-'}
                    </td>
                    <td data-label={t('Strip price', 'Patta qeemat')} className="right num">
                      {rupees(h.item.stripPrice)}
                    </td>
                    <td data-label={t('Shelf', 'Shelf')}>{h.item.shelf}</td>
                    <td data-label={t('Condition', 'Haalat')}>
                      <span className="row tight" style={{ justifyContent: 'inherit' }}>
                        {state(h).map((s) => (
                          <Status key={s.text} tone={s.tone}>
                            {s.text}
                          </Status>
                        ))}
                      </span>
                    </td>
                    <td className="right">
                      <span className="row tight" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => setOpen(m.id)}
                          aria-label={t(`Open ${medName(m)}`, `${medName(m)} kholein`)}
                        >
                          {t('Open', 'Kholein')}
                        </button>
                        {(h.low || h.out) && (
                          <button
                            type="button"
                            className="btn small"
                            onClick={() => setAdding(m.id)}
                            aria-label={t(`Restock ${medName(m)}`, `${medName(m)} ka stock add karein`)}
                          >
                            {t('Restock', 'Add')}
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="empty">
            {q
              ? t('No medicine matches your search.', 'Is talash ki koi dawai nahi.')
              : t('Nothing here. That is good.', 'Yahan kuch nahi. Yeh achhi baat hai.')}
          </p>
        )}
      </div>

      <div>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              `stock-${dateKey(now)}.csv`,
              ['Medicine', 'Salt', 'Barcode', 'Shelf', 'Batch', 'Expiry', 'Tablets', 'Strip size', 'Strip price', 'Expired'],
              all.flatMap((h) => {
                const m = med(h.item.medId);
                const rows = h.item.batches.length ? h.item.batches : [{ no: '', expiry: '', units: 0 }];
                return rows.map((b) => [
                  medName(m),
                  m.generic,
                  `#${m.barcode}`,
                  h.item.shelf,
                  b.no,
                  b.expiry,
                  b.units,
                  m.strip,
                  h.item.stripPrice,
                  b.expiry && daysToExpiry(b.expiry, now) < 0 ? 'yes' : 'no',
                ]);
              }),
            )
          }
        >
          <Download size={20} aria-hidden /> {t('Download for Excel', 'Excel ke liye download')}
        </button>
      </div>

      {open && <ItemDialog key={open} medId={open} onClose={() => setOpen(null)} onAdd={() => (setAdding(open), setOpen(null))} />}
      {adding && (
        <RestockDialog
          medId={adding === true ? null : adding}
          onClose={() => {
            setAdding(null);
            if (params.get('add')) setParams({}, { replace: true });
          }}
        />
      )}
    </main>
  );
}

function ItemDialog({ medId, onClose, onAdd }: { medId: string; onClose: () => void; onAdd: () => void }) {
  const { t, lang } = useT();
  const { activeStore } = useSlice('settings');
  const pharmacy = useSlice('pharmacy');
  const now = Date.now();
  const m = med(medId);
  const item = stockItem(pharmacy, activeStore, medId)!;
  const held = heldUnits(pharmacy, activeStore, medId, now);
  const [price, setPrice] = useState(String(item.stripPrice));
  const [low, setLow] = useState(Math.round(item.lowAt / m.strip));
  const [remove, setRemove] = useState<string | null>(null);
  const changed = Number(price) !== item.stripPrice || low * m.strip !== item.lowAt;

  const run = (change: (p: PharmacyState) => PharmacyState, ok: string) => {
    try {
      toast(ok, { undo: changeStock(activeStore, change) });
    } catch (e) {
      toast(e instanceof StockError ? e.say(lang) : t('Not saved. Try again', 'Save nahi hua. Dobara try karein'), { tone: 'bad' });
    }
  };

  return (
    <Modal wide title={medName(m)} onClose={onClose}>
      <p className="soft">
        {m.generic}, {t('shelf', 'shelf')} {item.shelf}, {t('barcode', 'barcode')} <span className="num">{m.barcode}</span>
      </p>
      {held > 0 && (
        <Status tone="info">
          {t(`${inStrips(held, m, 'en')} kept aside for patients`, `${inStrips(held, m, 'ru')} mareezon ke liye rakhi hai`)}
        </Status>
      )}

      <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: 'var(--field)' }}>
        <table className="table">
          <thead>
            <tr>
              <th>{t('Batch', 'Batch')}</th>
              <th>{t('Expires', 'Expiry')}</th>
              <th>{t('Quantity', 'Tadaad')}</th>
              <th>
                <span className="sr">{t('Actions', 'Kaam')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {item.batches.map((b) => (
              <tr key={b.id}>
                <td className="strong">{b.no}</td>
                <td className="nowrap">
                  {monthLabel(b.expiry)}{' '}
                  {isExpired(b, now) ? (
                    <Status tone="bad">{t('Expired', 'Expire')}</Status>
                  ) : (
                    daysToExpiry(b.expiry, now) <= 90 && <Status tone="warn">{t('Soon', 'Jald')}</Status>
                  )}
                </td>
                <td className="num">{inStrips(b.units, m, lang)}</td>
                <td className="right">
                  <button type="button" className="btn quiet danger small" onClick={() => setRemove(b.id)}>
                    <Trash2 size={18} aria-hidden /> {t('Remove', 'Hatayein')}
                  </button>
                </td>
              </tr>
            ))}
            {!item.batches.length && (
              <tr>
                <td colSpan={4}>{t('No stock on the shelf.', 'Shelf par stock nahi.')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {remove && (
        <Note tone="bad">
          <strong>
            {t(
              `Why is batch ${item.batches.find((b) => b.id === remove)?.no} being removed?`,
              `Batch ${item.batches.find((b) => b.id === remove)?.no} kyun hata rahe hain?`,
            )}
          </strong>
          <span className="row tight">
            {[
              { en: 'Expired', ru: 'Expire ho gaya' },
              { en: 'Damaged', ru: 'Kharab ho gaya' },
              { en: 'Returned to supplier', ru: 'Supplier ko wapas' },
            ].map((r) => (
              <button
                key={r.en}
                type="button"
                className="btn small danger"
                onClick={() => {
                  run(
                    (p) => writeOff(p, activeStore, medId, remove, r.en, ctx()),
                    t('Batch removed and written in the record', 'Batch hata diya aur record mein likh diya'),
                  );
                  setRemove(null);
                }}
              >
                {r[lang]}
              </button>
            ))}
            <button type="button" className="btn small" onClick={() => setRemove(null)}>
              {t('Keep it', 'Rehne dein')}
            </button>
          </span>
        </Note>
      )}

      <div className="row top" style={{ gap: '1.25rem' }}>
        <Field label={t(`Price of one strip (${m.strip}), Rs`, `Ek pattay (${m.strip}) ki qeemat, Rs`)}>
          {(f) => (
            <input
              {...f}
              className="input num"
              style={{ width: '9rem' }}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          )}
        </Field>
        <div className="field">
          <span className="label">{t('Warn me at this many strips', 'Itne pattay hone par batayein')}</span>
          <Stepper label={t('Warn at strips', 'Itne pattay par')} value={low} max={50} onChange={setLow} />
        </div>
      </div>
      <div className="modal-actions">
        <button
          type="button"
          className={`btn ${changed ? 'main' : ''}`}
          aria-disabled={!changed}
          onClick={() =>
            changed &&
            run(
              (p) => changePrice(p, activeStore, medId, Number(price), low * m.strip, ctx()),
              t('Saved. Patients see the new price', 'Save ho gaya. Mareezon ko nayi qeemat dikhegi'),
            )
          }
        >
          {t('Save price and warning', 'Qeemat aur warning save karein')}
        </button>
        <button type="button" className="btn" onClick={onAdd}>
          <PackagePlus size={20} aria-hidden /> {t('Add new stock', 'Naya stock add karein')}
        </button>
      </div>
    </Modal>
  );
}

function RestockDialog({ medId, onClose }: { medId: string | null; onClose: () => void }) {
  const { t, lang } = useT();
  const { activeStore } = useSlice('settings');
  const pharmacy = useSlice('pharmacy');
  const year = new Date().getFullYear();
  const [id, setId] = useState(medId);
  const [q, setQ] = useState(medId ? medName(med(medId)) : '');
  const m = findMed(id);
  const item = id ? stockItem(pharmacy, activeStore, id) : undefined;
  const [strips, setStrips] = useState('');
  const [batch, setBatch] = useState('');
  const [month, setMonth] = useState('');
  const [yr, setYr] = useState('');
  const [price, setPrice] = useState(item ? String(item.stripPrice) : '');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!m) return setError(t('Choose the medicine first', 'Pehle dawai chunein'));
    if (!month || !yr) return setError(t('Choose the expiry month and year from the box', 'Dabbay se expiry ka mahina aur saal chunein'));
    try {
      const units = Number(strips) * m.strip;
      const undo = changeStock(activeStore, (p) =>
        restock(
          p,
          { storeId: activeStore, medId: m.id, batchNo: batch, expiry: `${yr}-${month}`, units, stripPrice: Number(price) },
          ctx(),
        ),
      );
      toast(t(`${strips} strips of ${medName(m)} added`, `${medName(m)} ke ${strips} pattay add ho gaye`), {
        undo,
      });
      onClose();
    } catch (e) {
      setError(e instanceof StockError ? e.say(lang) : t('Not saved. Try again', 'Save nahi hua. Dobara try karein'));
    }
  };

  return (
    <Modal title={t('Add new stock', 'Naya stock add karein')} onClose={onClose}>
      <Field
        label={t('Medicine', 'Dawai')}
        hint={
          m
            ? `${m.generic}. ${item ? t(`Now ${inStrips(health(item, Date.now()).sellable, m, 'en')}`, `Abhi ${inStrips(health(item, Date.now()).sellable, m, 'ru')}`) : ''}`
            : t('Type a name or scan the barcode', 'Naam likhein ya barcode scan karein')
        }
      >
        {(f) => (
          <MedicineSearch
            id={f.id}
            describedBy={f['aria-describedby']}
            value={q}
            onType={(s) => {
              setQ(s);
              setId(null);
            }}
            onPick={(x) => {
              setId(x.id);
              setQ(medName(x));
              setPrice(String(stockItem(getState().pharmacy, activeStore, x.id)?.stripPrice ?? ''));
              setError(null);
            }}
          />
        )}
      </Field>
      <div className="pair-fields">
        <Field
          label={
            m ? t(`Strips received (${m.strip} in each)`, `Kitne pattay aaye (${m.strip} wale)`) : t('Strips received', 'Kitne pattay aaye')
          }
        >
          {(f) => (
            <input
              {...f}
              className="input num"
              inputMode="numeric"
              value={strips}
              onChange={(e) => setStrips(e.target.value.replace(/\D/g, '').slice(0, 4))}
            />
          )}
        </Field>
        <Field label={t('Price of one strip, Rs', 'Ek pattay ki qeemat, Rs')}>
          {(f) => (
            <input
              {...f}
              className="input num"
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          )}
        </Field>
        <Field label={t('Batch number on the box', 'Dabbay par batch number')}>
          {(f) => (
            <input
              {...f}
              className="input"
              value={batch}
              maxLength={20}
              autoCapitalize="characters"
              onChange={(e) => setBatch(e.target.value)}
            />
          )}
        </Field>
        <div className="field">
          <span className="label">{t('Expiry on the box', 'Dabbay par expiry')}</span>
          <div className="row tight" style={{ flexWrap: 'nowrap' }}>
            <select
              className="input"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label={t('Expiry month', 'Expiry mahina')}
            >
              <option value="">{t('Month', 'Mahina')}</option>
              {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((x) => (
                <option key={x} value={x}>
                  {monthLabel(`2026-${x}`).slice(0, 3)}
                </option>
              ))}
            </select>
            <select className="input" value={yr} onChange={(e) => setYr(e.target.value)} aria-label={t('Expiry year', 'Expiry saal')}>
              <option value="">{t('Year', 'Saal')}</option>
              {Array.from({ length: 7 }, (_, i) => String(year + i)).map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
      {m && Number(strips) > 0 && (
        <p>
          {t('This adds', 'Is se add hongi')} <strong className="num">{Number(strips) * m.strip}</strong>{' '}
          {lang === 'ru' ? 'goliyan' : 'tablets'}.
        </p>
      )}
      {error && (
        <Note tone="bad" role="alert">
          <span>{error}</span>
        </Note>
      )}
      <div className="modal-actions">
        <button type="button" className="btn main" onClick={save}>
          {t('Add to stock', 'Stock mein add karein')}
        </button>
      </div>
    </Modal>
  );
}
