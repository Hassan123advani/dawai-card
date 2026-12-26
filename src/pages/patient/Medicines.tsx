import { CalendarPlus, MessageCircle, Pencil, Plus, Printer, Trash2, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DoseCard } from '../../components/DoseCard';
import { DoseEditor } from '../../components/DoseEditor';
import { printNode } from '../../components/print';
import { SLOT_ICON } from '../../components/Strip';
import { toast } from '../../components/toast';
import { Choice, Field, Modal, Note, Status } from '../../components/ui';
import { findMed } from '../../data/medicines';
import { dp } from '../../data/principles';
import { FOOD_NAME, SLOT_NAME } from '../../data/words';
import { calendarFile } from '../../lib/calendar';
import { daysBetween, dateKey, shortDate } from '../../lib/dates';
import { download } from '../../lib/files';
import { formWord, half } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { editMed, removeMed } from '../../lib/patient';
import { activeSlots, courseUnits, isFinished, lastDate, notation, perDay, unitsLeftToTake } from '../../lib/schedule';
import { canSpeak, speak } from '../../lib/speech';
import { useNow, useSlice } from '../../lib/state';
import type { MedEntry } from '../../lib/types';
import { doseInUrdu } from '../../lib/urdu';

export function Medicines() {
  const { t, lang } = useT();
  const { meds, prescriptions } = useSlice('patient');
  const { slotTimes } = useSlice('settings');
  const now = useNow(60_000);
  const today = dateKey(now);
  const [edit, setEdit] = useState<MedEntry | null>(null);
  const [paper, setPaper] = useState<string | null>(null);

  const active = meds.filter((m) => !isFinished(m, today));
  const done = meds.filter((m) => isFinished(m, today));

  const planText = () =>
    [
      t('My medicines', 'Meri dawaiyan'),
      ...active.map((m) => {
        const form = findMed(m.medId)?.form;
        const when = m.asNeeded
          ? t('only when needed', 'sirf zaroorat par')
          : activeSlots(m.dose)
              .map((s) => `${SLOT_NAME[s][lang]} ${half(m.dose[s])} ${formWord(form, m.dose[s], lang)}`)
              .join(', ');
        return `- ${m.name} ${m.strength}: ${when}${m.food === 'any' ? '' : `, ${FOOD_NAME[m.food][lang].toLowerCase()}`}`;
      }),
      t('Please check with a doctor or pharmacist.', 'Doctor ya pharmacist se zaroor check karein.'),
    ].join('\n');

  return (
    <main id="main" className="page">
      <div className="page-head">
        <h1>{t('My medicines', 'Meri dawaiyan')}</h1>
        <Link to="/patient/add" className="btn main">
          <Plus size={20} aria-hidden /> {t('Add medicines', 'Dawaiyan add karein')}
        </Link>
      </div>

      {active.length > 0 && (
        <div className="row">
          <button
            type="button"
            className="btn small"
            onClick={() => printNode(t('My dose card', 'Mera dose card'), <DoseCard meds={active} times={slotTimes} lang={lang} />)}
          >
            <Printer size={20} aria-hidden /> {t('Print a dose card', 'Dose card print karein')}
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              download('nuskha-medicine-times.ics', calendarFile(active, slotTimes), 'text/calendar');
              toast(t('Calendar file saved. Open it to add the alarms', 'Calendar file save ho gayi. Alarm lagane ke liye usay kholein'));
            }}
          >
            <CalendarPlus size={20} aria-hidden /> {t('Add alarms to my phone', 'Phone mein alarm lagayein')}
          </button>
          <a className="btn small" href={`https://wa.me/?text=${encodeURIComponent(planText())}`} target="_blank" rel="noreferrer">
            <MessageCircle size={20} aria-hidden /> {t('Share with family on WhatsApp', 'WhatsApp par ghar walon ko bhejein')}
          </a>
        </div>
      )}

      {!active.length && (
        <div className="sheet empty">
          <p>
            {t(
              'No medicines are running. Add a prescription to see your doses here.',
              'Koi dawai nahi chal rahi. Parchi add karein to dose yahan dikhengi.',
            )}
          </p>
        </div>
      )}

      <div className="stack">
        {active.map((m) => (
          <Course
            key={m.id}
            m={m}
            today={today}
            onEdit={() => setEdit(m)}
            onPaper={(() => {
              const img = prescriptions.find((p) => p.id === m.rxId)?.image;
              return img ? () => setPaper(img) : null;
            })()}
          />
        ))}
      </div>

      {done.length > 0 && (
        <section className="sheet flush">
          <div className="sheet-head">
            <h2>{t('Finished or stopped', 'Khatam ya band')}</h2>
          </div>
          <ul className="alert-list">
            {done.map((m) => (
              <li key={m.id}>
                <span className="grow">
                  <strong>
                    {m.name} {m.strength}
                  </strong>{' '}
                  <span className="num soft">{notation(m.dose)}</span>
                  <br />
                  <span className="small soft">
                    {t('Started', 'Shuru')} {shortDate(m.startDate)}
                    {m.stopped && `, ${t('stopped', 'band ki')}`}
                  </span>
                </span>
                {m.stopped && (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => (
                      editMed(m.id, { stopped: false }),
                      toast(t(`${m.name} is running again`, `${m.name} dobara chal rahi hai`))
                    )}
                  >
                    {t('Start again', 'Dobara shuru karein')}
                  </button>
                )}
                <button
                  type="button"
                  className="btn quiet danger icon"
                  aria-label={t(`Delete ${m.name}`, `${m.name} hatayein`)}
                  onClick={() => toast(t(`${m.name} deleted`, `${m.name} hata di`), { undo: removeMed(m.id) })}
                >
                  <Trash2 size={20} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {edit && <EditDialog m={edit} onClose={() => setEdit(null)} />}
      {paper && (
        <Modal wide title={t('Your prescription', 'Aap ki parchi')} onClose={() => setPaper(null)}>
          <img src={paper} alt={t('The whole prescription', 'Poori parchi')} />
        </Modal>
      )}
    </main>
  );
}

function Course({ m, today, onEdit, onPaper }: { m: MedEntry; today: string; onEdit: () => void; onPaper: (() => void) | null }) {
  const { t, lang } = useT();
  const { doses } = useSlice('patient');
  const info = findMed(m.medId);
  const urdu = doseInUrdu(m.dose, m.food, info?.form, m.asNeeded);
  const day = daysBetween(m.startDate, today) + 1;
  const left = unitsLeftToTake(m, doses, today);
  const end = lastDate(m);
  const enough = m.asNeeded || m.have >= left;

  return (
    <article className="sheet course">
      <div className="row between top">
        <div>
          <h2>
            {m.name} {m.strength}
          </h2>
          {info && (
            <p className="soft">
              {info.use[lang]}, {info.generic}
            </p>
          )}
        </div>
        <div className="row tight">
          {canSpeak() && (
            <button
              type="button"
              className="btn quiet icon"
              aria-label={t(`Listen, ${m.name}`, `Sunein, ${m.name}`)}
              onClick={() =>
                speak(
                  `${m.name}، ${urdu}`,
                  `${m.name}, ${
                    m.asNeeded
                      ? 'only when needed'
                      : activeSlots(m.dose)
                          .map((s) => `${half(m.dose[s])} in the ${SLOT_NAME[s].en.toLowerCase()}`)
                          .join(', ')
                  }${m.food === 'any' ? '' : `, ${FOOD_NAME[m.food].en}`}`,
                )
              }
            >
              <Volume2 size={24} aria-hidden />
            </button>
          )}
          <button type="button" className="btn small" onClick={onEdit}>
            <Pencil size={18} aria-hidden /> {t('Change', 'Badlein')}
          </button>
        </div>
      </div>

      <div
        className="row"
        style={{ gap: '1.5rem' }}
        {...dp('consistency', 'Morning, noon and night use the same icon and word here, on Today, while checking and on paper.')}
      >
        {m.asNeeded ? <strong>{t('Only when needed', 'Sirf zaroorat par')}</strong> : <span className="shorthand">{notation(m.dose)}</span>}
        {activeSlots(m.dose).map((s) => {
          const Icon = SLOT_ICON[s];
          return (
            <span className="row tight" key={s}>
              <Icon size={24} aria-hidden />
              <span>
                {SLOT_NAME[s][lang]} <strong className="num">{half(m.dose[s])}</strong>
              </span>
            </span>
          );
        })}
        {m.food !== 'any' && <Status tone="info">{FOOD_NAME[m.food][lang]}</Status>}
      </div>
      <p className="ur" lang="ur">
        {urdu}
      </p>

      {!m.asNeeded && (
        <>
          {m.days !== null && (
            <div
              className="meter"
              role="img"
              aria-label={t(`Day ${Math.max(1, day)} of ${m.days}`, `Din ${Math.max(1, day)}, kul ${m.days}`)}
            >
              <i style={{ width: `${Math.min(100, Math.max(0, (1 - left / Math.max(1, courseUnits(m))) * 100))}%` }} />
            </div>
          )}
          <dl className="facts">
            <div>
              <dt>{t('Course', 'Course')}</dt>
              <dd>
                {m.days === null
                  ? t('Ongoing', 'Jaari')
                  : day < 1
                    ? t(`Starts ${shortDate(m.startDate)}`, `${shortDate(m.startDate)} se shuru`)
                    : t(`Day ${Math.min(day, m.days)} of ${m.days}`, `Din ${Math.min(day, m.days)}, kul ${m.days}`)}
              </dd>
            </div>
            {end && (
              <div>
                <dt>{t('Last dose', 'Aakhri dose')}</dt>
                <dd>{shortDate(end)}</dd>
              </div>
            )}
            <div>
              <dt>{m.days === null ? t('Needed for 30 days', '30 din ke liye') : t('Still to take', 'Abhi leni hain')}</dt>
              <dd className="num">
                {left} {formWord(info?.form, left, lang)}
              </dd>
            </div>
            <div>
              <dt>{t('At home', 'Ghar par')}</dt>
              <dd className="num">
                {half(m.have)}{' '}
                {!enough && (
                  <Status tone={m.have < perDay(m.dose) ? 'bad' : 'warn'}>
                    {t(`buy ${left - Math.floor(m.have)}`, `${left - Math.floor(m.have)} khareedein`)}
                  </Status>
                )}
              </dd>
            </div>
          </dl>
        </>
      )}
      {onPaper && (
        <div>
          <button type="button" className="btn quiet small edge" onClick={onPaper}>
            {t('See the paper this came from', 'Asal parchi dekhein')}
          </button>
        </div>
      )}
    </article>
  );
}

function EditDialog({ m, onClose }: { m: MedEntry; onClose: () => void }) {
  const { t, lang } = useT();
  const [dose, setDose] = useState(m.dose);
  const [food, setFood] = useState(m.food);
  const [days, setDays] = useState<string>(m.days === null ? '' : String(m.days));
  const [have, setHave] = useState(String(Math.floor(m.have)));
  const [stopping, setStopping] = useState(false);
  const noDose = !m.asNeeded && perDay(dose) === 0;
  const badDays = m.days !== null && !(Number(days) >= 1 && Number(days) <= 365);

  if (stopping)
    return (
      <Modal title={t(`Stop ${m.name}?`, `${m.name} band karein?`)} onClose={onClose}>
        <Note tone="warn">
          <span>
            {t(
              'Stop only if your doctor told you to. Antibiotics should be finished even when you feel better, unless your doctor says otherwise.',
              'Sirf tab band karein jab doctor ne kaha ho. Antibiotic behtar mehsoos hone par bhi poori karni hoti hai, jab tak doctor mana na kare.',
            )}
          </span>
        </Note>
        <div className="modal-actions">
          <button type="button" className="btn main" onClick={() => setStopping(false)}>
            {t('Keep taking it', 'Jaari rakhein')}
          </button>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              editMed(m.id, { stopped: true });
              onClose();
              toast(t(`${m.name} stopped`, `${m.name} band kar di`), { undo: () => editMed(m.id, { stopped: false }) });
            }}
          >
            {t('My doctor told me to stop', 'Doctor ne band karne ko kaha')}
          </button>
        </div>
      </Modal>
    );

  return (
    <Modal title={`${m.name} ${m.strength}`} onClose={onClose}>
      <Note>
        <span>
          {t('Change this only to match what your doctor wrote or told you.', 'Sirf wohi badlein jo doctor ne likha ya bataya ho.')}
        </span>
      </Note>
      {!m.asNeeded && (
        <>
          <div className="field">
            <span className="label">{t('Tablets each time', 'Har waqt kitni')}</span>
            <DoseEditor dose={dose} onChange={setDose} showEvening />
            {noDose && <span className="error">{t('Set at least one time', 'Kam az kam ek waqt chunein')}</span>}
          </div>
          {m.days !== null && (
            <Field
              label={t('For how many days in total', 'Kul kitne din')}
              error={badDays ? t('Write a number from 1 to 365', '1 se 365 tak number likhein') : null}
            >
              {(f) => (
                <input
                  {...f}
                  className="input num"
                  style={{ width: '7rem' }}
                  inputMode="numeric"
                  value={days}
                  onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 3))}
                />
              )}
            </Field>
          )}
        </>
      )}
      <div className="field">
        <span className="label">{t('With food', 'Khane ke sath')}</span>
        <Choice
          label={t('With food', 'Khane ke sath')}
          value={food}
          onChange={setFood}
          options={(['before', 'after', 'any'] as const).map((v) => ({ value: v, label: FOOD_NAME[v][lang] }))}
        />
      </div>
      <Field
        label={t('Tablets at home now', 'Abhi ghar par kitni goliyan')}
        hint={t('Count again after buying more', 'Aur khareedne ke baad dobara gin kar likhein')}
      >
        {(f) => (
          <input
            {...f}
            className="input num"
            style={{ width: '7rem' }}
            inputMode="numeric"
            value={have}
            onChange={(e) => setHave(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        )}
      </Field>
      <div className="modal-actions">
        <button
          type="button"
          className="btn main"
          aria-disabled={noDose || badDays}
          onClick={() => {
            if (noDose || badDays) return;
            const before = { dose: m.dose, food: m.food, days: m.days, have: m.have };
            editMed(m.id, { dose, food, days: m.days === null ? null : Number(days), have: Number(have) });
            onClose();
            toast(t('Changes saved', 'Tabdeeli save ho gayi'), { undo: () => editMed(m.id, before) });
          }}
        >
          {t('Save changes', 'Save karein')}
        </button>
        <button type="button" className="btn danger" onClick={() => setStopping(true)}>
          {t('Stop this medicine', 'Yeh dawai band karein')}
        </button>
      </div>
    </Modal>
  );
}
