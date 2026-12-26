import { Banknote, CreditCard, Plus, Search, Smartphone, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Receipt } from '../../components/Receipt';
import { ReceiptActions } from '../../components/ReceiptActions';
import { toast } from '../../components/toast';
import { Choice, Field, Modal, Note, Status, Stepper } from '../../components/ui';
import { med, medName } from '../../data/medicines';
import { dp } from '../../data/principles';
import { clock, shortDate } from '../../lib/dates';
import { ago, cleanPhone, inStrips, prettyPhone, rupees, validPhone } from '../../lib/format';
import { useT } from '../../lib/i18n';
import {
  available,
  cancelHold,
  cancelSale,
  completeSale,
  customerSales,
  findCustomer,
  holdActive,
  lineTotal,
  StockError,
  stockItem,
} from '../../lib/inventory';
import { searchMedicines } from '../../lib/match';
import { receiveTablets } from '../../lib/patient';
import { popSound } from '../../lib/sound';
import { changeStock, ctx, getState, update, useNow, useSlice } from '../../lib/state';
import type { Hold, HoldItem, Medicine, Sale } from '../../lib/types';

interface Line {
  medId: string;
  strips: number;
  loose: number;
  insteadOf?: string;
  howTo?: HoldItem['howTo'];
}

const units = (l: Line) => l.strips * med(l.medId).strip + l.loose;

export function Billing() {
  const { t, lang } = useT();
  const { activeStore } = useSlice('settings');
  const pharmacy = useSlice('pharmacy');
  const now = useNow();
  const [q, setQ] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [discount, setDiscount] = useState('');
  const [payment, setPayment] = useState<Sale['payment']>('cash');
  const [cash, setCash] = useState('');
  const [seenRx, setSeenRx] = useState(false);
  const [swapOk, setSwapOk] = useState(false);
  const [hold, setHold] = useState<Hold | null>(null);
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState<Sale | null>(null);
  const box = useRef<HTMLInputElement>(null);

  const free = (medId: string) => available(pharmacy, activeStore, medId, now, hold?.id);
  const waiting = pharmacy.holds.filter((h) => h.storeId === activeStore && holdActive(h, now) && h.id !== hold?.id);

  const popular = useMemo(() => {
    const n = new Map<string, number>();
    for (const s of pharmacy.sales) if (s.storeId === activeStore) for (const l of s.lines) n.set(l.medId, (n.get(l.medId) ?? 0) + 1);
    return [...n]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([id]) => med(id));
  }, [pharmacy.sales, activeStore]);
  const results = q.trim() ? searchMedicines(q, 10) : popular;

  const add = (m: Medicine) => {
    const left = free(m.id);
    const has = lines.find((l) => l.medId === m.id);
    if (has) {
      if (units(has) + m.strip > left)
        return toast(
          t(`Only ${inStrips(left, m, 'en')} of ${medName(m)} in stock`, `${medName(m)} sirf ${inStrips(left, m, 'ru')} mojood hai`),
          { tone: 'bad' },
        );
      setLines((list) => list.map((l) => (l === has ? { ...l, strips: l.strips + 1 } : l)));
    } else {
      // A cut strip of a medicine that is only sold whole cannot be billed.
      if (!left || (!m.loose && left < m.strip))
        return toast(t(`${medName(m)} is out of stock`, `${medName(m)} khatam hai`), { tone: 'bad' });
      setLines((list) => [...list, left >= m.strip ? { medId: m.id, strips: 1, loose: 0 } : { medId: m.id, strips: 0, loose: left }]);
    }
    popSound();
    setQ('');
    box.current?.focus();
  };

  const enter = () => {
    const code = q.trim();
    if (!code) return;
    if (/^\d{8,}$/.test(code) && !results.length)
      return toast(t('No medicine has this barcode. Check the number', 'Is barcode ki koi dawai nahi. Number check karein'), {
        tone: 'bad',
      });
    if (results[0]) add(results[0]);
  };

  const setLine = (l: Line, patch: Partial<Line>) => {
    const next = { ...l, ...patch };
    const m = med(l.medId);
    if (units(next) > free(l.medId))
      return toast(
        t(
          `Only ${inStrips(free(l.medId), m, 'en')} of ${medName(m)} in stock`,
          `${medName(m)} sirf ${inStrips(free(l.medId), m, 'ru')} mojood hai`,
        ),
        { tone: 'bad' },
      );
    setLines((list) => list.map((x) => (x === l ? next : x)));
  };

  const clear = () => {
    setLines([]);
    setPhone('');
    setName('');
    setDiscount('');
    setCash('');
    setPayment('cash');
    setSeenRx(false);
    setSwapOk(false);
    setHold(null);
    setTried(false);
  };

  const openHold = (h: Hold) => {
    const open = { lines, phone, name, hold };
    setLines(
      h.items.map((i) => ({
        medId: i.medId,
        strips: Math.floor(i.units / med(i.medId).strip),
        loose: i.units % med(i.medId).strip,
        insteadOf: i.insteadOf,
        howTo: i.howTo,
      })),
    );
    setPhone(prettyPhone(h.phone));
    setName(h.name);
    setHold(h);
    setSeenRx(false);
    setSwapOk(false);
    setTried(false);
    toast(t(`Order ${h.code} is on the bill`, `Order ${h.code} bill par aa gaya`), {
      undo: open.lines.length ? () => (setLines(open.lines), setPhone(open.phone), setName(open.name), setHold(open.hold)) : undefined,
    });
  };

  const price = (l: Line) => lineTotal(l.medId, stockItem(pharmacy, activeStore, l.medId)?.stripPrice ?? 0, units(l));
  const subtotal = lines.reduce((n, l) => n + price(l), 0);
  const off = Math.min(Number(discount) || 0, subtotal);
  const total = subtotal - off;
  const given = cash ? Number(cash) : null;
  const customer = validPhone(phone) ? findCustomer(pharmacy, activeStore, phone) : undefined;
  const visits = customer ? customerSales(pharmacy, customer.id) : [];
  const needRx = lines.some((l) => med(l.medId).rx);
  const needSwap = lines.some((l) => l.insteadOf);

  const errors = {
    empty: !lines.length,
    zero: lines.some((l) => units(l) === 0),
    phone: phone.trim() !== '' && !validPhone(phone),
    cash: payment === 'cash' && given !== null && given < total,
    discount: (Number(discount) || 0) > subtotal,
    rx: needRx && !seenRx,
    swap: needSwap && !swapOk,
  };

  const pay = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) {
      if (errors.empty) toast(t('Add a medicine first', 'Pehle dawai add karein'), { tone: 'bad' });
      return;
    }
    try {
      const made = completeSale(
        getState().pharmacy,
        {
          storeId: activeStore,
          lines: lines.map((l) => ({ medId: l.medId, units: units(l), howTo: l.howTo })),
          discount: off,
          payment,
          cashGiven: given,
          phone,
          customerName: name,
          holdId: hold?.id ?? null,
        },
        ctx(),
      );
      update('pharmacy', () => made.state);
      if (hold && hold.phone === getState().patient.phone) receiveTablets(made.sale.lines.map((l) => ({ medId: l.medId, units: l.units })));
      setDone(made.sale);
      clear();
    } catch (e) {
      toast(e instanceof StockError ? e.say(lang) : t('The bill was not saved. Try again', 'Bill save nahi hua. Dobara try karein'), {
        tone: 'bad',
      });
    }
  };

  // Shop staff should be able to start typing straight away, but a phone keyboard must not jump up on its own.
  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches) box.current?.focus();
  }, []);

  return (
    <main id="main" className="page">
      <h1>{t('Billing', 'Billing')}</h1>

      {waiting.length > 0 && (
        <section className="sheet flush">
          <div className="sheet-head">
            <h2>{t('Orders kept aside for patients', 'Mareezon ke liye rakhay hue order')}</h2>
          </div>
          <ul className="alert-list">
            {waiting.map((h) => (
              <li key={h.id} className="row">
                <span className="code num" style={{ fontSize: '1.6rem' }}>
                  {h.code}
                </span>
                <span className="grow" style={{ minWidth: '13rem' }}>
                  <strong>{h.name || t('Customer', 'Customer')}</strong>, <span className="num">{prettyPhone(h.phone)}</span>
                  <br />
                  <span className="small soft">
                    {h.items.map((i) => `${medName(med(i.medId))} (${inStrips(i.units, med(i.medId), lang)})`).join(', ')}.{' '}
                    {t('Until', 'Waqt')} {clock(h.expiresAt)}
                  </span>
                  {h.items.some((i) => i.insteadOf) && (
                    <>
                      <br />
                      <Status tone="warn">{t('Patient asks for another brand', 'Mareez doosra brand maang raha hai')}</Status>
                    </>
                  )}
                </span>
                <button type="button" className="btn main small" onClick={() => openHold(h)}>
                  {t('Put on the bill', 'Bill par layein')}
                </button>
                <button
                  type="button"
                  className="btn quiet danger small"
                  onClick={() => {
                    const undo = changeStock(activeStore, (p) => cancelHold(p, h.id, Date.now()));
                    toast(t(`Order ${h.code} released`, `Order ${h.code} chhor diya`), { undo });
                  }}
                >
                  {t('Release', 'Chhorein')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="till" {...dp('simplicity', 'Search on the left, bill on the right. Nothing else competes for attention.')}>
        <section className="sheet flush">
          <div style={{ padding: '1.25rem' }}>
            <div className="finder">
              <Search size={24} aria-hidden />
              <input
                ref={box}
                className="input"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), enter())}
                placeholder={t('Medicine name, salt or barcode', 'Dawai ka naam, salt ya barcode')}
                aria-label={t('Search medicine or scan barcode', 'Dawai dhoondein ya barcode scan karein')}
                spellCheck={false}
                autoComplete="off"
              />
            </div>
            <p className="hint" style={{ marginTop: '0.4rem' }}>
              {t(
                'Press Enter to add the first result. A barcode scanner works here too.',
                'Pehla result add karne ke liye Enter dabayein. Barcode scanner bhi yahan chalta hai.',
              )}
            </p>
          </div>
          <div className="shelf" aria-live="polite">
            {!q.trim() && (
              <p className="small soft" style={{ padding: '0 1.25rem 0.5rem' }}>
                {t('Sold most often here', 'Yahan zyada bikne wali')}
              </p>
            )}
            {results.map((m) => {
              const left = free(m.id);
              const item = stockItem(pharmacy, activeStore, m.id);
              return (
                <button key={m.id} type="button" className="shelf-item" disabled={!left} onClick={() => add(m)}>
                  <span>
                    <strong>{medName(m)}</strong>
                    <br />
                    <span className="small soft">
                      {m.generic}
                      {item && `, ${t('shelf', 'shelf')} ${item.shelf}`}
                    </span>
                  </span>
                  <span className="right">
                    <span className="num strong">{item ? rupees(item.stripPrice) : '-'}</span>
                    <br />
                    {left ? (
                      <span className={`small num ${item && left <= item.lowAt ? 'strong' : 'soft'}`}>{inStrips(left, m, lang)}</span>
                    ) : (
                      <Status tone="bad">{t('Out', 'Khatam')}</Status>
                    )}
                  </span>
                  <span className="plus" aria-hidden>
                    <Plus size={20} />
                  </span>
                </button>
              );
            })}
            {!results.length && (
              <p className="empty">
                {t(
                  `Nothing found for "${q}". Check the spelling or type the salt.`,
                  `"${q}" nahi mila. Spelling check karein ya salt ka naam likhein.`,
                )}
              </p>
            )}
          </div>
        </section>

        <section className="sheet flush bill" aria-label={t('Bill', 'Bill')}>
          <div className="sheet-head">
            <h2>{hold ? t(`Bill for order ${hold.code}`, `Order ${hold.code} ka bill`) : t('Bill', 'Bill')}</h2>
            {lines.length > 0 && (
              <button
                type="button"
                className="btn quiet small"
                onClick={() => {
                  const before = { lines, phone, name, hold };
                  clear();
                  toast(t('Bill cleared', 'Bill saaf kar diya'), {
                    undo: () => (setLines(before.lines), setPhone(before.phone), setName(before.name), setHold(before.hold)),
                  });
                }}
              >
                {t('Clear', 'Saaf karein')}
              </button>
            )}
          </div>

          {!lines.length && (
            <p className="empty soft">{t('Search for a medicine to start the bill.', 'Bill shuru karne ke liye dawai dhoondein.')}</p>
          )}
          <ul className="bill-lines">
            {lines.map((l) => {
              const m = med(l.medId);
              return (
                <li key={l.medId}>
                  <div className="row between top">
                    <span className="grow">
                      <strong>{medName(m)}</strong> {m.rx && <span className="small soft">{t('(prescription)', '(parchi wali)')}</span>}
                      {l.insteadOf && (
                        <>
                          <br />
                          <Status tone="warn">
                            {t(`Instead of ${medName(med(l.insteadOf))}`, `${medName(med(l.insteadOf))} ki jagah`)}
                          </Status>
                        </>
                      )}
                    </span>
                    <strong className="num">{rupees(price(l))}</strong>
                  </div>
                  <div className="row between">
                    <div className="row">
                      <div className="stack tight">
                        <span className="small soft">{t(`Strips of ${m.strip}`, `${m.strip} wale pattay`)}</span>
                        <Stepper
                          label={t(`Strips of ${medName(m)}`, `${medName(m)} ke pattay`)}
                          value={l.strips}
                          onChange={(strips) => setLine(l, { strips })}
                        />
                      </div>
                      {m.loose && (
                        <div className="stack tight">
                          <span className="small soft">{t('Loose tablets', 'Khuli goliyan')}</span>
                          <Stepper
                            label={t(`Loose tablets of ${medName(m)}`, `${medName(m)} ki khuli goliyan`)}
                            value={l.loose}
                            max={m.strip - 1}
                            onChange={(loose) => setLine(l, { loose })}
                          />
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn quiet danger icon"
                      onClick={() => setLines((list) => list.filter((x) => x !== l))}
                      aria-label={t(`Remove ${medName(m)}`, `${medName(m)} hatayein`)}
                    >
                      <Trash2 size={20} aria-hidden />
                    </button>
                  </div>
                  {tried && units(l) === 0 && (
                    <span className="error">{t('Set a quantity or remove it', 'Tadaad likhein ya hata dein')}</span>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="stack" style={{ padding: '1.1rem 1.25rem', borderTop: '1px solid var(--line)' }}>
            <div className="pair-fields" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(10rem, 1fr))' }}>
              <Field
                label={t('Customer phone (optional)', 'Customer phone (zaroori nahi)')}
                error={
                  (tried || cleanPhone(phone).length >= 11) && errors.phone
                    ? t('11 digits, like 0300 1234567', '11 hindse, jaise 0300 1234567')
                    : null
                }
              >
                {(f) => (
                  <input
                    {...f}
                    className="input num"
                    inputMode="tel"
                    placeholder="0300 1234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                )}
              </Field>
              <Field label={t('Name (optional)', 'Naam (zaroori nahi)')}>
                {(f) => (
                  <input
                    {...f}
                    className="input"
                    maxLength={40}
                    value={customer && !name ? customer.name : name}
                    onChange={(e) => setName(e.target.value)}
                  />
                )}
              </Field>
            </div>
            {validPhone(phone) &&
              (customer ? (
                <Note tone="info">
                  <span>
                    <strong>
                      <UserCheck size={18} aria-hidden style={{ verticalAlign: '-3px' }} />{' '}
                      {t(
                        `Returning customer, ${visits.length} ${visits.length === 1 ? 'visit' : 'visits'}`,
                        `Purana customer, ${visits.length} dafa aaye`,
                      )}
                    </strong>
                    {visits[0] && (
                      <>
                        <br />
                        {t('Last', 'Aakhri')} {ago(visits[0].at, now, lang)}: {visits[0].lines.map((l) => med(l.medId).brand).join(', ')}
                      </>
                    )}
                  </span>
                </Note>
              ) : (
                <Status tone="ok">
                  <UserPlus size={16} aria-hidden /> {t('New customer', 'Naya customer')}
                </Status>
              ))}

            {needRx && (
              <div {...dp('error', 'Prescription medicines cannot be billed until the paper has been seen.')}>
                <label className="tick">
                  <input type="checkbox" checked={seenRx} onChange={(e) => setSeenRx(e.target.checked)} />
                  <span>{t("I have seen the doctor's prescription", 'Maine doctor ki parchi dekh li hai')}</span>
                </label>
                {tried && errors.rx && (
                  <span className="error">
                    {t('Needed for the prescription medicines on this bill', 'Is bill ki parchi wali dawaiyon ke liye zaroori hai')}
                  </span>
                )}
              </div>
            )}
            {needSwap && (
              <div>
                <label className="tick">
                  <input type="checkbox" checked={swapOk} onChange={(e) => setSwapOk(e.target.checked)} />
                  <span>
                    {t(
                      'I checked the other brand with the customer: same salt, same strength',
                      'Maine doosra brand customer ke sath check kar liya: wohi salt, wohi taqat',
                    )}
                  </span>
                </label>
                {tried && errors.swap && (
                  <span className="error">
                    {t('A pharmacist must check the change of brand', 'Brand badalne se pehle pharmacist ka check zaroori hai')}
                  </span>
                )}
              </div>
            )}

            <Choice<Sale['payment']>
              label={t('Paid by', 'Adaigi')}
              value={payment}
              onChange={setPayment}
              options={[
                {
                  value: 'cash',
                  label: (
                    <>
                      <Banknote size={20} aria-hidden /> {t('Cash', 'Cash')}
                    </>
                  ),
                },
                {
                  value: 'wallet',
                  label: (
                    <>
                      <Smartphone size={20} aria-hidden /> {t('Wallet', 'Wallet')}
                    </>
                  ),
                },
                {
                  value: 'card',
                  label: (
                    <>
                      <CreditCard size={20} aria-hidden /> {t('Card', 'Card')}
                    </>
                  ),
                },
              ]}
            />
            <div className="pair-fields" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(10rem, 1fr))' }}>
              <Field label={t('Discount, Rs', 'Riayat, Rs')} error={errors.discount ? t('More than the bill', 'Bill se zyada hai') : null}>
                {(f) => (
                  <input
                    {...f}
                    className="input num"
                    inputMode="numeric"
                    placeholder="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                )}
              </Field>
              {payment === 'cash' && (
                <Field
                  label={t('Cash received, Rs', 'Cash mila, Rs')}
                  error={errors.cash ? t(`Rs ${total - (given ?? 0)} short`, `Rs ${total - (given ?? 0)} kam hain`) : null}
                >
                  {(f) => (
                    <input
                      {...f}
                      className="input num"
                      inputMode="numeric"
                      placeholder={String(total)}
                      value={cash}
                      onChange={(e) => setCash(e.target.value.replace(/\D/g, '').slice(0, 7))}
                    />
                  )}
                </Field>
              )}
            </div>
          </div>

          <div className="bill-total">
            {off > 0 && (
              <>
                <div className="sum">
                  <span>{t('Subtotal', 'Subtotal')}</span>
                  <span className="num">{rupees(subtotal)}</span>
                </div>
                <div className="sum">
                  <span>{t('Discount', 'Riayat')}</span>
                  <span className="num">- {rupees(off)}</span>
                </div>
              </>
            )}
            <div className="sum total">
              <span>{t('Total', 'Total')}</span>
              <span className="num">{rupees(total)}</span>
            </div>
            {payment === 'cash' && given !== null && given >= total && total > 0 && (
              <div className="sum strong">
                <span>{t('Give back', 'Wapas dein')}</span>
                <span className="num">{rupees(given - total)}</span>
              </div>
            )}
            <button type="button" className={`btn big full ${lines.length ? 'main' : ''}`} onClick={pay} aria-disabled={!lines.length}>
              {t('Take payment', 'Payment lein')}
            </button>
          </div>
        </section>
      </div>

      {done && <DoneDialog saleId={done.id} onClose={() => (setDone(null), box.current?.focus())} />}
    </main>
  );
}

function DoneDialog({ saleId, onClose }: { saleId: string; onClose: () => void }) {
  const { t } = useT();
  const { sales, customers } = useSlice('pharmacy');
  const sale = sales.find((s) => s.id === saleId)!;
  const customer = customers.find((c) => c.id === sale.customerId);
  return (
    <Modal title={t(`Bill ${sale.no} saved`, `Bill ${sale.no} save ho gaya`)} onClose={onClose}>
      <div className="stack" {...dp('feedback', 'The receipt opens at once with the bill number and the change to give back.')}>
        {sale.cashGiven !== null && sale.cashGiven > sale.total && (
          <Note tone="ok">
            <strong>{t(`Give back ${rupees(sale.cashGiven - sale.total)}`, `${rupees(sale.cashGiven - sale.total)} wapas dein`)}</strong>
          </Note>
        )}
        {!sale.synced && (
          <Status tone="warn">
            {t('Saved here. It will be sent when the internet is back', 'Yahan save hai. Internet aane par bhej diya jayega')}
          </Status>
        )}
        <Receipt sale={sale} customer={customer} />
      </div>
      <ReceiptActions sale={sale} customer={customer} />
      <button type="button" className="btn" onClick={onClose}>
        {t('Next customer', 'Agla customer')}
      </button>
      <CancelBill sale={sale} onDone={onClose} />
    </Modal>
  );
}

const REASONS = [
  { en: 'Wrong medicine or quantity', ru: 'Ghalat dawai ya tadaad' },
  { en: 'Customer changed their mind', ru: 'Customer ka irada badal gaya' },
  { en: 'Medicine returned', ru: 'Dawai wapas aayi' },
];

/** Used on the receipt and in the list of bills. The bill stays on record, marked as cancelled. */
export function CancelBill({ sale, onDone }: { sale: Sale; onDone: () => void }) {
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  if (sale.status === 'cancelled' || sale.sample) return null;
  if (!open)
    return (
      <button type="button" className="btn quiet danger small" onClick={() => setOpen(true)}>
        {t('Something wrong? Cancel this bill', 'Kuch ghalat hai? Yeh bill cancel karein')}
      </button>
    );
  return (
    <Note tone="bad">
      <strong>
        {t(
          `Cancel bill ${sale.no}? The tablets go back into stock.`,
          `Bill ${sale.no} cancel karein? Goliyan stock mein wapas aa jayengi.`,
        )}
      </strong>
      <span className="row tight">
        {REASONS.map((r) => (
          <button
            key={r.en}
            type="button"
            className="btn small danger"
            onClick={() => {
              try {
                update('pharmacy', (p) => cancelSale(p, sale.id, r.en, ctx()));
                const h = getState().pharmacy.holds.find((x) => x.id === sale.holdId);
                if (h && h.phone === getState().patient.phone) receiveTablets(sale.lines.map((l) => ({ medId: l.medId, units: -l.units })));
                toast(t(`Bill ${sale.no} cancelled, stock is back`, `Bill ${sale.no} cancel, stock wapas aa gaya`));
                onDone();
              } catch (e) {
                toast(e instanceof StockError ? e.say(lang) : t('The bill could not be cancelled', 'Bill cancel nahi ho saka'), {
                  tone: 'bad',
                });
              }
            }}
          >
            {r[lang]}
          </button>
        ))}
        <button type="button" className="btn small" onClick={() => setOpen(false)}>
          {t('Keep the bill', 'Bill rehne dein')}
        </button>
      </span>
      <span className="small">
        {t('Sold on', 'Bikri ki tareekh')} {shortDate(sale.at)}, {clock(sale.at)}
      </span>
    </Note>
  );
}
