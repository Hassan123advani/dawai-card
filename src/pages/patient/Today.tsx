import { Check, ScanLine, ShoppingBasket, Store, TestTubeDiagonal, Volume2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClashList } from '../../components/ClashList';
import { Strip } from '../../components/Strip';
import { toast } from '../../components/toast';
import { Modal, Note, Status } from '../../components/ui';
import { findMed } from '../../data/medicines';
import { dp } from '../../data/principles';
import { store } from '../../data/stores';
import { FOOD_NAME, SLOT_NAME } from '../../data/words';
import { addDays, clock, dateKey, longDate, shortDate, weekdayLetter } from '../../lib/dates';
import { formWord, half, until } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { holdActive, withHolds } from '../../lib/inventory';
import { skipDose, takeDoses, undoDoses } from '../../lib/patient';
import { dayEvents, history, hoursToNext, isFinished, nextGroup, refills, type DoseEvent } from '../../lib/schedule';
import { popSound } from '../../lib/sound';
import { canSpeak, speak } from '../../lib/speech';
import { useNow, useSlice } from '../../lib/state';
import { SLOTS } from '../../lib/types';
import { doseInUrdu } from '../../lib/urdu';

export function Today() {
  const { t } = useT();
  const patient = useSlice('patient');
  const { meds, doses, phone } = patient;
  const { slotTimes } = useSlice('settings');
  const { holds } = useSlice('pharmacy');
  const now = useNow();
  const [ask, setAsk] = useState<DoseEvent | null>(null);

  const today = dateKey(now);
  const events = useMemo(() => dayEvents(meds, doses, today, slotTimes, now), [meds, doses, today, slotTimes, now]);
  const next = useMemo(() => nextGroup(meds, doses, slotTimes, now), [meds, doses, slotTimes, now]);
  const active = meds.filter((m) => !isFinished(m, today));

  if (!active.length && !events.length) return <Empty hadSome={meds.length > 0} />;

  const slots = SLOTS.filter((s) => s !== 'evening' || events.some((e) => e.slot === 'evening'));
  const late = events.filter((e) => e.status === 'late');
  const low = refills(withHolds(patient, holds, now), doses, today);
  const week = history(meds, doses, slotTimes, now);
  const sos = active.filter((m) => m.asNeeded);
  const later = active.filter((m) => !m.asNeeded && m.startDate > today);
  const hold = holds.find((h) => holdActive(h, now) && h.phone === phone && phone);

  const take = (list: DoseEvent[]) => {
    takeDoses(list);
    popSound();
    const keys = list.map((e) => ({ key: e.key, entryId: e.entry.id }));
    toast(
      list.length === 1
        ? t(`${list[0].entry.name} marked as taken`, `${list[0].entry.name} le li, likh liya`)
        : t(`${list.length} medicines marked as taken`, `${list.length} dawaiyan le leen, likh liya`),
      { undo: () => undoDoses(keys) },
    );
  };
  const press = (e: DoseEvent) => (e.status === 'due' ? take([e]) : setAsk(e));

  const readAloud = () => {
    const list = next.length ? next : events;
    speak(
      list
        .map(
          (e) =>
            `${e.entry.name}، ${doseInUrdu({ morning: 0, noon: 0, evening: 0, night: 0, [e.slot]: e.units }, e.entry.food, findMed(e.entry.medId)?.form)}`,
        )
        .join('۔ '),
      list
        .map((e) => `${e.entry.name}, ${half(e.units)} ${formWord(findMed(e.entry.medId)?.form, e.units, 'en')} at ${clock(e.at)}`)
        .join('. '),
    );
  };

  return (
    <main id="main" className="page">
      <div className="page-head">
        <h1>{longDate(now)}</h1>
        {canSpeak() && (
          <button
            type="button"
            className="btn small"
            onClick={readAloud}
            {...dp('accessibility', 'Listen reads the next dose aloud in Urdu, for people who cannot read well.')}
          >
            <Volume2 size={20} aria-hidden /> {t('Listen', 'Sunein')}
          </button>
        )}
      </div>

      <div className="columns">
        <div className="stack wide">
          <NextDose group={next} now={now} today={today} onTake={take} allDone={events.length > 0 && events.every((e) => e.record)} />

          {late.length > 0 && (
            <Note tone="warn">
              <strong>
                {t(
                  `Not marked yet: ${late.map((e) => e.entry.name).join(', ')}`,
                  `Abhi tak nahi likhi: ${late.map((e) => e.entry.name).join(', ')}`,
                )}
              </strong>
              <span>
                {t(
                  'Press the pill below to say if you took it. Do not take two doses together to catch up. If you are not sure, ask your pharmacist.',
                  'Neeche goli dabayein aur batayein ke li thi ya nahi. Kami poori karne ke liye do dose ek sath na lein. Shak ho to pharmacist se poochein.',
                )}
              </span>
            </Note>
          )}

          <section className="stack">
            <h2>{t("Today's strip", 'Aaj ka patta')}</h2>
            {events.length ? (
              <div {...dp('affordance', 'Pills sit in raised bubbles, so people press them the way they press a real strip.')}>
                <Strip events={events} slots={slots} times={slotTimes} onPress={press} />
              </div>
            ) : (
              <p className="soft">{t('No fixed doses today.', 'Aaj koi muqarrar dose nahi.')}</p>
            )}
            {later.length > 0 && (
              <p>
                <strong>{t('Not started yet:', 'Abhi shuru nahi hui:')}</strong>{' '}
                {later
                  .map(
                    (m) =>
                      `${m.name} ${m.strength}, ${m.startDate === addDays(today, 1) ? t('from tomorrow', 'kal se') : t(`from ${shortDate(m.startDate)}`, `${shortDate(m.startDate)} se`)} ${clock(slotTimes[m.startSlot])}`,
                  )
                  .join('. ')}
                .
              </p>
            )}
            {sos.length > 0 && (
              <p>
                <strong>{t('Only when needed:', 'Sirf zaroorat par:')}</strong> {sos.map((m) => `${m.name} ${m.strength}`).join(', ')}
              </p>
            )}
          </section>
        </div>

        <aside className="stack">
          {hold && (
            <div className="sheet stack tight">
              <Status tone="ok">{t('Kept aside for you', 'Aap ke liye rakhi hai')}</Status>
              <h3>{store(hold.storeId).name}</h3>
              <p>
                {t(
                  `Show code ${hold.code} before ${clock(hold.expiresAt)}.`,
                  `${clock(hold.expiresAt)} se pehle code ${hold.code} dikhayein.`,
                )}
              </p>
              <Link to="/patient/find">{t('See the order', 'Order dekhein')}</Link>
            </div>
          )}
          {low.length > 0 && (
            <div className="sheet stack">
              <h3>{low.every((r) => r.entry.have === 0) ? t('Still to buy', 'Khareedni hain') : t('Running out', 'Khatam hone wali')}</h3>
              <ul className="stack tight">
                {low.map((r) => (
                  <li key={r.entry.id}>
                    <strong>{r.entry.name}</strong>
                    <br />
                    <Status tone={r.daysLeft < 1 && r.entry.have > 0 ? 'bad' : 'warn'}>
                      {r.entry.have === 0
                        ? t(`None at home, need ${r.short}`, `Ghar par nahi, ${r.short} chahiyen`)
                        : r.daysLeft < 1
                          ? t(`Ends today, need ${r.short} more`, `Aaj khatam, ${r.short} aur chahiyen`)
                          : t(
                              `${r.daysLeft} ${r.daysLeft === 1 ? 'day' : 'days'} left, need ${r.short} more`,
                              `${r.daysLeft} din baqi, ${r.short} aur chahiyen`,
                            )}
                    </Status>
                  </li>
                ))}
              </ul>
              <Link to="/patient/find" className="btn main">
                <ShoppingBasket size={20} aria-hidden /> {t('Find these medicines', 'Yeh dawaiyan dhoondein')}
              </Link>
            </div>
          )}
          <ClashList meds={active} compact />
          <Week days={week} />
        </aside>
      </div>

      {ask && <DoseDialog event={ask} onClose={() => setAsk(null)} onTake={take} now={now} />}
    </main>
  );
}

function NextDose({
  group,
  now,
  today,
  onTake,
  allDone,
}: {
  group: DoseEvent[];
  now: number;
  today: string;
  onTake: (e: DoseEvent[]) => void;
  allDone: boolean;
}) {
  const { t, lang } = useT();
  if (!group.length) {
    return (
      <section className="next done">
        <p className="when">{t('Nothing more to take', 'Ab koi dose baqi nahi')}</p>
        <p className="soft">{t('Your course is complete.', 'Aap ka course mukammal hai.')}</p>
      </section>
    );
  }
  const first = group[0];
  const due = group.some((e) => e.status === 'due');
  const tomorrow = first.date !== today;
  return (
    <section
      className={`next ${allDone && tomorrow ? 'done' : ''}`}
      {...dp('hierarchy', 'The next dose is the only dark block on the page and carries the largest text.')}
    >
      <div>
        <p className="when" {...dp('visibility', 'The next dose and its time are always the first thing in view.')}>
          {due
            ? t('Time to take', 'Dawai lene ka waqt')
            : tomorrow
              ? allDone
                ? t('All taken for today', 'Aaj ki sab le leen')
                : t(`Next, tomorrow ${clock(first.at)}`, `Agli dose kal ${clock(first.at)}`)
              : t(`Next at ${clock(first.at)}`, `Agli dose ${clock(first.at)}`)}
        </p>
        <p className="soft">
          {due
            ? `${SLOT_NAME[first.slot][lang]}, ${clock(first.at)}`
            : tomorrow && allDone
              ? t(`Next dose tomorrow at ${clock(first.at)}`, `Agli dose kal ${clock(first.at)} par`)
              : `${SLOT_NAME[first.slot][lang]}, ${until(first.at, now, lang)}`}
        </p>
      </div>
      <ul className="list">
        {group.map((e) => {
          const m = findMed(e.entry.medId);
          return (
            <li key={e.key}>
              <span className={`mini ${m?.form ?? 'tablet'}`} aria-hidden />
              <span className="grow">
                <strong>
                  {e.entry.name} {e.entry.strength}
                </strong>
                <span className="soft">
                  {half(e.units)} {formWord(m?.form, e.units, lang)}
                  {e.entry.food !== 'any' && `, ${FOOD_NAME[e.entry.food][lang].toLowerCase()}`}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {due && (
        <button
          type="button"
          className="btn big"
          onClick={() => onTake(group)}
          {...dp('visibility', 'The one thing to do now has its own large button.')}
        >
          <Check size={26} strokeWidth={3} aria-hidden />
          {group.length === 1 ? t('I took it', 'Maine le li') : t(`I took all ${group.length}`, `Maine ${group.length} le leen`)}
        </button>
      )}
    </section>
  );
}

/** Asked only when a press could be a mistake: too early, late, or already marked. */
function DoseDialog({
  event: e,
  onClose,
  onTake,
  now,
}: {
  event: DoseEvent;
  onClose: () => void;
  onTake: (e: DoseEvent[]) => void;
  now: number;
}) {
  const { t, lang } = useT();
  const { slotTimes } = useSlice('settings');
  const name = `${e.entry.name} ${e.entry.strength}`;
  const close = (
    <button type="button" className="btn quiet" onClick={onClose}>
      {t('Close', 'Band karein')}
    </button>
  );

  if (e.record)
    return (
      <Modal title={name} onClose={onClose}>
        <p>
          {e.record.status === 'taken'
            ? t(`Marked as taken at ${clock(e.record.at)}.`, `${clock(e.record.at)} par likha gaya ke le li.`)
            : t('Marked as skipped.', 'Likha gaya ke yeh dose chhor di.')}
        </p>
        <div className="modal-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              undoDoses([{ key: e.key, entryId: e.entry.id }]);
              onClose();
              toast(t('Mark removed', 'Nishan hata diya'));
            }}
          >
            {t('This was a mistake, remove it', 'Yeh ghalti thi, hatayein')}
          </button>
          {close}
        </div>
      </Modal>
    );

  const early = e.status === 'later';
  const gap = hoursToNext(e.entry, e.date, e.slot, slotTimes, now);
  return (
    <Modal
      title={early ? t('This dose is for later', 'Yeh dose baad ke liye hai') : t(`Did you take ${name}?`, `Kya aap ne ${name} li?`)}
      onClose={onClose}
    >
      <p>
        {early
          ? t(
              `${name} is due at ${clock(e.at)}. Mark it as taken only if you really took it now.`,
              `${name} ka waqt ${clock(e.at)} hai. Sirf tab likhein jab waqai abhi li ho.`,
            )
          : t(
              `It was due at ${clock(e.at)} (${SLOT_NAME[e.slot].en.toLowerCase()}).`,
              `Iska waqt ${clock(e.at)} (${SLOT_NAME[e.slot].ru.toLowerCase()}) tha.`,
            )}
      </p>
      {!early && gap !== null && gap < 6 && (
        <Note tone="warn">
          <span>
            {gap <= 0
              ? t(
                  'The time for your next dose has already come. Do not take two doses together. Ask your pharmacist what to do about the missed one.',
                  'Agli dose ka waqt ho chuka hai. Do dose ek sath na lein. Reh gayi dose ke baray mein pharmacist se poochein.',
                )
              : t(
                  `Your next dose is ${until(now + gap * 3_600_000, now, lang)}. If you have not taken this one, ask your pharmacist before taking it now.`,
                  `Agli dose ${until(now + gap * 3_600_000, now, lang)} hai. Agar yeh nahi li to abhi lene se pehle pharmacist se poochein.`,
                )}
          </span>
        </Note>
      )}
      <div className="modal-actions">
        <button
          type="button"
          className="btn main"
          onClick={() => {
            onTake([e]);
            onClose();
          }}
        >
          {early ? t('Yes, I took it now', 'Haan, abhi li hai') : t('Yes, I took it', 'Haan, li thi')}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (!early) {
              skipDose(e);
              toast(t('Dose marked as skipped', 'Likh liya ke dose chhor di'), {
                undo: () => undoDoses([{ key: e.key, entryId: e.entry.id }]),
              });
            }
            onClose();
          }}
        >
          {early ? t('Not yet', 'Abhi nahi') : t('No, I skipped it', 'Nahi, chhor di')}
        </button>
      </div>
    </Modal>
  );
}

function Week({ days }: { days: { date: string; taken: number; due: number }[] }) {
  const { t } = useT();
  const taken = days.reduce((n, d) => n + d.taken, 0);
  const due = days.reduce((n, d) => n + d.due, 0);
  if (!due) return null;
  return (
    <div className="sheet stack">
      <div>
        <h3>{t('Last 7 days', 'Pichlay 7 din')}</h3>
        <p className="soft">{t(`${taken} of ${due} doses taken`, `${due} mein se ${taken} dose li`)}</p>
      </div>
      <ul className="week">
        {days.map((d) => (
          <li key={d.date}>
            <span
              className="bar"
              role="img"
              aria-label={
                d.due
                  ? t(`${longDate(d.date)}: ${d.taken} of ${d.due}`, `${longDate(d.date)}: ${d.due} mein se ${d.taken}`)
                  : t(`${longDate(d.date)}: no doses`, `${longDate(d.date)}: koi dose nahi`)
              }
            >
              <i style={{ height: d.due ? `${(d.taken / d.due) * 100}%` : 0 }} />
            </span>
            <span className="small num">{d.due ? `${d.taken}/${d.due}` : '-'}</span>
            <span className="small soft">{weekdayLetter(d.date)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Empty({ hadSome }: { hadSome: boolean }) {
  const { t } = useT();
  return (
    <main id="main" className="page narrow">
      <h1>
        {hadSome ? t('No medicines right now', 'Abhi koi dawai nahi') : t('Start with your prescription', 'Apni parchi se shuru karein')}
      </h1>
      <div className="sheet empty">
        <p>
          {t(
            'Take a picture of the paper your doctor gave you. You check what was read, and your dose times appear here.',
            'Doctor ki di hui parchi ki tasveer lein. Aap parha hua check karein, phir dose ke waqt yahan aa jayenge.',
          )}
        </p>
        <Link to="/patient/add" className="btn main big">
          <ScanLine size={22} aria-hidden /> {t('Add my prescription', 'Meri parchi add karein')}
        </Link>
      </div>
      <div className="sheet empty">
        <h2>{t('Just trying it out?', 'Sirf dekhna hai?')}</h2>
        <p>
          {t(
            'Use a practice prescription. It works exactly like a real one.',
            'Practice parchi istemal karein. Yeh bilkul asli ki tarah kaam karti hai.',
          )}
        </p>
        <div className="row">
          <Link to="/patient/add?sample=printed" className="btn">
            <TestTubeDiagonal size={20} aria-hidden /> {t('Try a practice prescription', 'Practice parchi try karein')}
          </Link>
          <Link to="/store" className="btn quiet">
            <Store size={20} aria-hidden /> {t('See the store side', 'Store ka hissa dekhein')}
          </Link>
        </div>
      </div>
    </main>
  );
}
