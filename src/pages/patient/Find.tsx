import { Clock, LocateFixed, MapPin, Repeat, ShoppingBasket } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MedicineSearch } from '../../components/MedicineSearch';
import { toast } from '../../components/toast';
import { useAct } from '../../components/useAct';
import { Choice, Field, Modal, Note, Status, Stepper } from '../../components/ui';
import { findMed, med, medName } from '../../data/medicines';
import { dp } from '../../data/principles';
import { AREAS, store } from '../../data/stores';
import { compareStores, isOpen, sortOffers, type BasketLine, type BasketOffer, type Need, type SortBy, type Swap } from '../../lib/basket';
import { clock } from '../../lib/dates';
import { ago, cleanPhone, formWord, inStrips, prettyPhone, rupees, rupeesEach, until, validPhone } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { holdActive, HOLD_HOURS, withHolds } from '../../lib/inventory';
import { act } from '../../lib/live';
import { isFinished, unitsLeftToTake } from '../../lib/schedule';
import { setSettings, update, useNow, useSlice } from '../../lib/state';
import type { Hold, HoldItem, MedEntry, Medicine } from '../../lib/types';

type Mode = 'rx' | 'one';

export function Find() {
  const { t, lang } = useT();
  const patient = useSlice('patient');
  const pharmacy = useSlice('pharmacy');
  const shared = useSlice('live');
  const { area, here } = useSlice('settings');
  const now = useNow();

  const wanted = useMemo(
    () =>
      withHolds(patient, pharmacy.holds, now)
        .filter((m) => m.medId && !isFinished(m) && !m.asNeeded)
        .map((m) => ({ entry: m, units: Math.max(0, unitsLeftToTake(m, patient.doses) - Math.floor(m.have)) }))
        .filter((x) => x.units > 0),
    [patient, pharmacy.holds, now],
  );
  const unlisted = patient.meds.filter((m) => !m.medId && !isFinished(m));

  const [mode, setMode] = useState<Mode>(wanted.length ? 'rx' : 'one');
  const [off, setOff] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<SortBy>('cheap');
  const [query, setQuery] = useState('');
  const [one, setOne] = useState<Medicine | null>(null);
  const [strips, setStrips] = useState(1);
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  const [booking, setBooking] = useState<{ offer: BasketOffer; items: HoldItem[]; total: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const needs: Need[] = useMemo(() => {
    if (mode === 'one') return one ? [{ medId: one.id, units: strips * one.strip }] : [];
    const sum = new Map<string, number>();
    for (const w of wanted) if (!off.has(w.entry.id)) sum.set(w.entry.medId!, (sum.get(w.entry.medId!) ?? 0) + w.units);
    return [...sum].map(([medId, units]) => ({ medId, units }));
  }, [mode, one, strips, wanted, off]);

  const from = here ?? AREAS[area] ?? AREAS['Gulshan-e-Iqbal'];
  const offers = useMemo(() => sortOffers(compareStores(needs, pharmacy, from, now), sort), [needs, pharmacy, from, now, sort]);
  const best = offers[0]?.complete ? offers[0] : null;
  const full = offers.filter((o) => o.complete);
  const dearest = full.length > 1 ? Math.max(...full.map((o) => o.total)) : 0;
  const holds = pharmacy.holds.filter((h) => h.phone && h.phone === patient.phone && now - h.createdAt < 86_400_000);
  const live = holds.some((h) => holdActive(h, now));

  const locate = () => {
    if (!navigator.geolocation)
      return toast(
        t('This phone cannot share its location. Choose your area instead', 'Yeh phone location nahi de sakta. Apna ilaqa chunein'),
        { tone: 'bad' },
      );
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        setSettings({ here: { lat: p.coords.latitude, lng: p.coords.longitude } });
        toast(t('Distances now start from where you are', 'Ab faasla aap ki jagah se hai'));
      },
      () => {
        setLocating(false);
        toast(t('Location was not shared. Choose your area instead', 'Location nahi mili. Apna ilaqa chunein'), { tone: 'bad' });
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return (
    <main id="main" className="page">
      <div>
        <h1>{t('Find medicine', 'Dawai dhoondein')}</h1>
        <p className="soft">
          {t('Demo stores and sample prices in Karachi.', 'Karachi ke demo stores aur sample qeematein.')}{' '}
          <Link to="/live">
            {shared
              ? t('Live with another phone', 'Doosre phone ke sath live')
              : t('Connect a store on another phone', 'Doosre phone ka store jorein')}
          </Link>
        </p>
      </div>

      {holds.map((h) => (
        <HoldCard key={h.id} hold={h} now={now} />
      ))}

      <section className="sheet stack" {...dp('simplicity', 'Three choices only: which medicine, where you are, and cheapest or nearest.')}>
        <Choice<Mode>
          label={t('What to look for', 'Kya dhoondna hai')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'rx', label: t(`My prescription (${wanted.length})`, `Meri parchi (${wanted.length})`) },
            { value: 'one', label: t('One medicine', 'Ek dawai') },
          ]}
        />

        {mode === 'rx' &&
          (wanted.length ? (
            <ul className="stack tight">
              {wanted.map(({ entry, units }) => {
                const m = med(entry.medId!);
                return (
                  <li key={entry.id}>
                    <label className="tick">
                      <input
                        type="checkbox"
                        checked={!off.has(entry.id)}
                        onChange={() =>
                          setOff((s) => {
                            const next = new Set(s);
                            if (!next.delete(entry.id)) next.add(entry.id);
                            return next;
                          })
                        }
                      />
                      <span>
                        <strong>{medName(m)}</strong>,{' '}
                        <span className="num">
                          {units} {formWord(m.form, units, lang)}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
              {unlisted.length > 0 && (
                <li className="small soft">
                  {t(
                    `Not in the stores' list, ask by phone: ${unlisted.map((m) => m.name).join(', ')}`,
                    `Stores ki list mein nahi, phone par poochein: ${unlisted.map((m) => m.name).join(', ')}`,
                  )}
                </li>
              )}
            </ul>
          ) : (
            <div className="stack tight">
              <p>
                {patient.meds.some((m) => !isFinished(m))
                  ? live
                    ? t('Everything you need is kept aside for you.', 'Aap ko jo chahiye woh aap ke liye rakha hua hai.')
                    : t('You have enough tablets at home for your medicines.', 'Aap ke paas apni dawaiyon ki kaafi goliyan ghar par hain.')
                  : t('You have not added a prescription yet.', 'Aap ne abhi parchi add nahi ki.')}
              </p>
              <p>
                <Link to="/patient/add">{t('Add a prescription', 'Parchi add karein')}</Link>
              </p>
            </div>
          ))}

        {mode === 'one' && (
          <div className="row top">
            <div className="grow" style={{ minWidth: 'min(15rem, 100%)' }}>
              <Field label={t('Medicine name, or what it is for', 'Dawai ka naam, ya kis liye hai')}>
                {(f) => (
                  <MedicineSearch
                    id={f.id}
                    value={query}
                    placeholder={t('Panadol, fever, metformin', 'Panadol, bukhar, metformin')}
                    onType={(s) => {
                      setQuery(s);
                      setOne(null);
                    }}
                    onPick={(m) => {
                      setOne(m);
                      setQuery(medName(m));
                      setStrips(1);
                    }}
                  />
                )}
              </Field>
            </div>
            {one && (
              <div className="field">
                <span className="label">{t(`Strips of ${one.strip}`, `${one.strip} wale pattay`)}</span>
                <Stepper label={t('Strips', 'Pattay')} value={strips} min={1} max={20} onChange={setStrips} />
              </div>
            )}
          </div>
        )}

        <div className="row" style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
          <Field label={t('Your area', 'Aap ka ilaqa')}>
            {(f) => (
              <select
                {...f}
                className="input"
                value={here ? 'here' : area}
                onChange={(e) => setSettings({ area: e.target.value, here: null })}
              >
                {here && <option value="here">{t('My location', 'Meri location')}</option>}
                {Object.keys(AREAS).map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            )}
          </Field>
          <button
            type="button"
            className="btn small"
            style={{ alignSelf: 'end', minHeight: '3rem' }}
            onClick={locate}
            aria-disabled={locating}
          >
            <LocateFixed size={20} aria-hidden />{' '}
            {locating ? t('Finding you', 'Dhoond rahe hain') : t('Use my location', 'Meri location lein')}
          </button>
          <div className="field">
            <span className="label">{t('Show first', 'Pehle dikhayein')}</span>
            <Choice<SortBy>
              label={t('Show first', 'Pehle dikhayein')}
              value={sort}
              onChange={setSort}
              options={[
                { value: 'cheap', label: t('Cheapest', 'Sab se sasta') },
                { value: 'near', label: t('Nearest', 'Sab se qareeb') },
              ]}
            />
          </div>
        </div>
      </section>

      {needs.length > 0 && (
        <section className="stack" aria-live="polite">
          <div>
            <h2>
              {full.length
                ? t(
                    `${full.length} of ${offers.length} stores have ${needs.length > 1 ? 'everything' : 'it'}`,
                    `${offers.length} mein se ${full.length} stores par ${needs.length > 1 ? 'sab kuch' : 'yeh'} hai`,
                  )
                : t('No store has everything right now', 'Abhi kisi store par sab kuch nahi')}
            </h2>
            {best && dearest > best.total && sort === 'cheap' && (
              <p>
                {t(
                  `The cheapest saves you ${rupees(dearest - best.total)} compared with the most expensive.`,
                  `Sab se sasta store sab se mehngay se ${rupees(dearest - best.total)} kam leta hai.`,
                )}
              </p>
            )}
          </div>
          {offers.map((o) => (
            <OfferCard
              key={o.store.id}
              offer={o}
              best={o === best}
              single={mode === 'one'}
              now={now}
              here={Boolean(here)}
              swaps={swaps}
              setSwap={(medId, to) =>
                setSwaps((s) => {
                  const k = `${o.store.id}|${medId}`;
                  const { [k]: _old, ...rest } = s;
                  return to ? { ...rest, [k]: to } : rest;
                })
              }
              onHold={(items, total) => setBooking({ offer: o, items: withHowTo(items, mode === 'rx' ? patient.meds : []), total })}
            />
          ))}
        </section>
      )}

      <Note>
        <span>
          {t(
            'A different brand is only suggested when the salt and the strength are exactly the same. Still, never change a medicine without asking your doctor or pharmacist.',
            'Doosra brand sirf tab dikhaya jata hai jab salt aur taqat bilkul wohi ho. Phir bhi doctor ya pharmacist se pooche baghair dawai na badlein.',
          )}
        </span>
      </Note>

      {booking && <HoldDialog {...booking} fromPrescription={mode === 'rx'} onClose={() => setBooking(null)} />}
    </main>
  );
}

/** Sends the dose along with the order, so the store can print it on the receipt. */
const withHowTo = (items: HoldItem[], meds: MedEntry[]): HoldItem[] =>
  items.map((i) => {
    const m = meds.find((x) => x.medId === (i.insteadOf ?? i.medId) && !x.stopped);
    return m ? { ...i, howTo: { dose: m.dose, food: m.food, days: m.days } } : i;
  });

function OfferCard({
  offer: o,
  best,
  single,
  now,
  here,
  swaps,
  setSwap,
  onHold,
}: {
  offer: BasketOffer;
  best: boolean;
  single: boolean;
  now: number;
  here: boolean;
  swaps: Record<string, string>;
  setSwap: (medId: string, to: string | null) => void;
  onHold: (items: HoldItem[], total: number) => void;
}) {
  const { t, lang } = useT();
  const open = isOpen(o.store, now);
  const chosen = (medId: string): Swap | undefined =>
    o.lines.find((l) => l.medId === medId)?.swaps.find((s) => s.medId === swaps[`${o.store.id}|${medId}`]);
  const items: HoldItem[] = o.lines.flatMap((l): HoldItem[] => {
    if (l.ok) return [{ medId: l.medId, units: l.buy }];
    const s = chosen(l.medId);
    return s ? [{ medId: s.medId, units: s.units, insteadOf: l.medId }] : [];
  });
  const total = o.total + o.lines.reduce((n, l) => n + (chosen(l.medId)?.total ?? 0), 0);
  const feed = useSlice('pharmacy').published[o.store.id];
  const missing = o.lines.filter((l) => !l.ok);
  const fine = o.lines.filter((l) => l.ok);

  const line = (l: BasketLine) => {
    const m = med(l.medId);
    const swap = chosen(l.medId);
    return (
      <li key={l.medId}>
        <div className="row between">
          <span>
            <strong>{medName(m)}</strong>{' '}
            <span className="small soft num">
              {inStrips(l.buy, m, lang)}
              {l.buy > l.need && ` (${t('sold in full strips', 'poora patta milta hai')})`}
            </span>
          </span>
          {l.ok ? (
            <span className="num strong">{rupees(l.total)}</span>
          ) : (
            <Status tone="bad">
              {l.inStock ? t(`Only ${l.inStock} left`, `Sirf ${l.inStock} baqi`) : t('Out of stock', 'Khatam hai')}
            </Status>
          )}
        </div>
        {!l.ok && l.swaps.length > 0 && (
          <div className="swap">
            <span>
              <strong>
                {t(`Same salt here: ${medName(med(l.swaps[0].medId))}`, `Yahan same salt hai: ${medName(med(l.swaps[0].medId))}`)}
              </strong>
              , {rupees(l.swaps[0].total)}. {t('Both are', 'Dono')} {m.generic} {m.strength}
              {lang === 'ru' ? ' hain' : ''}.
            </span>
            <div className="row tight">
              <button
                type="button"
                className="btn small"
                aria-pressed={Boolean(swap)}
                onClick={() => setSwap(l.medId, swap ? null : l.swaps[0].medId)}
              >
                <Repeat size={18} aria-hidden />{' '}
                {swap ? t('Do not ask for it', 'Rehne dein') : t('Ask the pharmacist for this', 'Pharmacist se yeh poochein')}
              </button>
              {swap && (
                <span className="small strong">
                  {t('Added to your order. The pharmacist must agree first.', 'Order mein shamil. Pehle pharmacist ki haan zaroori hai.')}
                </span>
              )}
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <article className={`offer ${best ? 'best' : o.complete ? '' : 'part'}`}>
      {best && (
        <p className="ribbon">
          {single ? t('Best match', 'Sab se behtar') : t('Best match: has everything', 'Sab se behtar: sab kuch hai')}
        </p>
      )}
      <div className="in">
        <div className="row between top">
          <div className="grow" style={{ minWidth: 'min(13rem, 100%)' }}>
            <h3>{o.store.name}</h3>
            <p className="soft">
              <MapPin size={17} aria-hidden style={{ verticalAlign: '-3px' }} /> {o.store.area},{' '}
              <span className="num">{o.km < 100 ? o.km.toFixed(1) : Math.round(o.km)} km</span>{' '}
              {here ? t('from you', 'aap se') : t('from your area', 'aap ke ilaqay se')}
            </p>
            <div className="row tight" style={{ marginTop: '0.4rem' }}>
              {o.complete ? (
                <Status tone="ok">
                  {single ? t('In stock', 'Mojood hai') : t(`Has all ${o.lines.length}`, `Sab ${o.lines.length} hain`)}
                </Status>
              ) : (
                <Status tone={o.have ? 'warn' : 'bad'}>
                  {single || !o.have
                    ? t('Out of stock', 'Khatam hai')
                    : t(`Has ${o.have} of ${o.lines.length}`, `${o.lines.length} mein se ${o.have}`)}
                </Status>
              )}
              <Status>
                {open
                  ? o.store.opens === o.store.closes
                    ? t('Open 24 hours', '24 ghante khula')
                    : t('Open now', 'Abhi khula hai')
                  : t(
                      `Closed, opens ${clock(`${String(o.store.opens).padStart(2, '0')}:00`)}`,
                      `Band hai, ${clock(`${String(o.store.opens).padStart(2, '0')}:00`)} par khulega`,
                    )}
              </Status>
              {o.old ? (
                <Status tone="warn">
                  {t(
                    `Stock list is old (${ago(o.updatedAt, now, lang)}). Call first`,
                    `Stock list purani hai (${ago(o.updatedAt, now, lang)}). Pehle call karein`,
                  )}
                </Status>
              ) : (
                <span className="small soft">
                  {t('Stock updated', 'Stock update')} {ago(o.updatedAt, now, lang)}
                </span>
              )}
            </div>
          </div>
          {items.length > 0 && (
            <div
              className="right"
              {...(best ? dp('simplicity', 'One total for the whole prescription, so nobody has to add up prices.') : {})}
            >
              <p className="price num">{rupees(total)}</p>
              <p className="small soft">
                {items.length === o.lines.length
                  ? single
                    ? t(`${rupeesEach(total / items[0].units)} per tablet`, `${rupeesEach(total / items[0].units)} fi goli`)
                    : t('for everything', 'sab ka')
                  : t(`for ${items.length} of ${o.lines.length}`, `${o.lines.length} mein se ${items.length} ka`)}
              </p>
            </div>
          )}
        </div>

        {missing.length > 0 && <ul className="lines">{missing.map(line)}</ul>}
        {!single &&
          fine.length > 0 &&
          (best ? (
            <ul className="lines">{fine.map(line)}</ul>
          ) : (
            <details>
              <summary>
                {missing.length
                  ? t(`${fine.length} in stock, see prices`, `${fine.length} mojood, qeemat dekhein`)
                  : t('See each price', 'Har dawai ki qeemat dekhein')}
              </summary>
              <ul className="lines">{fine.map(line)}</ul>
            </details>
          ))}

        {items.length > 0 && (
          <div className="row">
            <button type="button" className={`btn ${best ? 'main' : ''}`} onClick={() => onHold(items, total)}>
              <ShoppingBasket size={20} aria-hidden />{' '}
              {t(`Keep it aside for ${HOLD_HOURS} hours`, `${HOLD_HOURS} ghante ke liye rakhwayein`)}
            </button>
            {single && feed?.items[o.lines[0].medId] && (
              <span className="small soft num">
                {rupees(feed.items[o.lines[0].medId].stripPrice)} {t('per strip', 'fi patta')}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function HoldDialog({
  offer,
  items,
  total,
  fromPrescription,
  onClose,
}: {
  offer: BasketOffer;
  items: HoldItem[];
  total: number;
  fromPrescription: boolean;
  onClose: () => void;
}) {
  const { t, lang } = useT();
  const patient = useSlice('patient');
  const [name, setName] = useState(patient.name);
  const [phone, setPhone] = useState(patient.phone);
  const [tried, setTried] = useState(false);
  const { busy, run } = useAct();
  const swapped = items.some((i) => i.insteadOf);
  const rx = items.some((i) => med(i.medId).rx);
  const badPhone = tried && !validPhone(phone);

  const send = () => {
    setTried(true);
    if (!validPhone(phone)) return;
    const who = { name: name.trim(), phone: cleanPhone(phone) };
    void run(async () => {
      // Saved first: orders are shown by phone number, so this one shows up even if the store's answer gets lost.
      update('patient', (p) => ({ ...p, ...who }));
      const { hold } = await act({ type: 'hold', input: { storeId: offer.store.id, ...who, items, fromPrescription } });
      onClose();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast(t(`Kept aside. Your code is ${hold!.code}`, `Rakh di gayi. Aap ka code ${hold!.code} hai`));
    });
  };

  return (
    <Modal title={t(`Keep it aside at ${offer.store.name}`, `${offer.store.name} par rakhwayein`)} onClose={onClose}>
      <ul className="stack tight">
        {items.map((i) => (
          <li key={i.medId} className="row between">
            <span>
              <strong>{medName(med(i.medId))}</strong> <span className="small soft">{inStrips(i.units, med(i.medId), lang)}</span>
              {i.insteadOf && (
                <>
                  <br />
                  <Status tone="warn">{t(`Instead of ${medName(med(i.insteadOf))}`, `${medName(med(i.insteadOf))} ki jagah`)}</Status>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="row between strong">
        <span>{t('Pay at the store', 'Store par paise dein')}</span>
        <span className="num">{rupees(total)}</span>
      </p>
      {offer.old && (
        <Note tone="warn">
          <span>
            {t(
              'This store has not updated its stock for more than a day. Call before you go.',
              'Is store ne ek din se zyada se stock update nahi kiya. Jane se pehle call karein.',
            )}
          </span>
        </Note>
      )}
      {(swapped || rx) && (
        <Note tone={swapped ? 'warn' : 'info'}>
          {swapped && (
            <span>
              {t(
                'You asked for another brand. The pharmacist will check it with you before billing.',
                'Aap ne doosra brand maanga hai. Pharmacist bill se pehle aap ke sath check karega.',
              )}
            </span>
          )}
          {rx && (
            <span>
              {t('Bring the paper prescription. The store must see it.', 'Asal parchi sath layein. Store ke liye dekhna zaroori hai.')}
            </span>
          )}
        </Note>
      )}
      <Field
        label={t('Your phone number', 'Aap ka phone number')}
        error={
          badPhone
            ? t('Write an 11-digit mobile number, like 0300 1234567', '11 hindson ka mobile number likhein, jaise 0300 1234567')
            : null
        }
        hint={t('The store finds your order by this number', 'Store isi number se aap ka order dhoondega')}
      >
        {(f) => (
          <input
            {...f}
            className="input num"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        )}
      </Field>
      <Field label={t('Your name (optional)', 'Aap ka naam (zaroori nahi)')}>
        {(f) => (
          <input {...f} className="input" autoComplete="name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        )}
      </Field>
      <div className="modal-actions">
        <button type="button" className="btn main big" onClick={send} aria-disabled={busy}>
          {busy
            ? t('Asking the store', 'Store se pooch rahe hain')
            : t(`Keep it aside for ${HOLD_HOURS} hours`, `${HOLD_HOURS} ghante ke liye rakhwayein`)}
        </button>
      </div>
    </Modal>
  );
}

function HoldCard({ hold: h, now }: { hold: Hold; now: number }) {
  const { t, lang } = useT();
  const { busy, run } = useAct();
  const live = holdActive(h, now);
  const s = store(h.storeId);
  if (h.status === 'cancelled') return null;
  if (h.status === 'collected')
    return (
      <Note tone="ok">
        <span>
          <strong>{t(`Order ${h.code} collected from ${s.name}.`, `Order ${h.code} ${s.name} se mil gaya.`)}</strong>{' '}
          {t('The tablets were added to your medicines at home.', 'Goliyan aap ke ghar ke hisaab mein shamil ho gayin.')}
        </span>
      </Note>
    );
  if (!live)
    return (
      <Note tone="warn">
        <span>
          {t(
            `Order ${h.code} at ${s.name} has expired. The store may have sold it. You can order again below.`,
            `${s.name} par order ${h.code} ka waqt khatam ho gaya. Neeche se dobara order kar sakte hain.`,
          )}
        </span>
      </Note>
    );
  return (
    <section className="sheet stack" role="status">
      <div className="row between top">
        <div>
          <Status tone="ok">{t('Kept aside for you', 'Aap ke liye rakhi hai')}</Status>
          <h2 style={{ marginTop: '0.5rem' }}>{s.name}</h2>
          <p className="soft">{s.address}</p>
        </div>
        <div className="right">
          <p className="small soft">{t('Show this code', 'Yeh code dikhayein')}</p>
          <p className="code num">{h.code}</p>
        </div>
      </div>
      <p>
        <Clock size={18} aria-hidden style={{ verticalAlign: '-3px' }} />{' '}
        {t(
          `Collect before ${clock(h.expiresAt)} (${until(h.expiresAt, now, lang)}).`,
          `${clock(h.expiresAt)} se pehle le lein (${until(h.expiresAt, now, lang)}).`,
        )}{' '}
        {t('Phone', 'Phone')} {prettyPhone(h.phone)}.
      </p>
      <p className="small">{h.items.map((i) => `${medName(med(i.medId))} (${inStrips(i.units, findMed(i.medId)!, lang)})`).join(', ')}</p>
      <div>
        <button
          type="button"
          className="btn small danger"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await act({ type: 'cancelHold', holdId: h.id });
              toast(t('Order cancelled. The store can sell it again', 'Order cancel. Store ab isay bech sakta hai'));
            })
          }
        >
          {t('Cancel this order', 'Order cancel karein')}
        </button>
      </div>
    </section>
  );
}
