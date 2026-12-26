import { BellRing, Check, Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { findMed } from '../data/medicines';
import { FOOD_NAME, pick } from '../data/words';
import { clock, dateKey } from '../lib/dates';
import { formWord, half } from '../lib/format';
import { useT } from '../lib/i18n';
import { skipDose, takeDoses, undoDoses } from '../lib/patient';
import { dayEvents, type DoseEvent } from '../lib/schedule';
import { alarmSound, popSound } from '../lib/sound';
import { getState, useNow, useSlice } from '../lib/state';
import { toast } from './toast';
import { Modal } from './ui';

const RING_FOR = 15 * 60_000;
const SNOOZE = 10 * 60_000;
const SEEN = 'nuskha:rung';

/** Alarms already shown, shared by all open tabs, so one dose never rings twice. */
const rung = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '{}');
  } catch {
    return {};
  }
};
const markRung = (keys: string[], until: number) => {
  const now = Date.now();
  const keep = Object.fromEntries(Object.entries(rung()).filter(([, t]) => t > now - 86_400_000));
  for (const k of keys) keep[k] = until;
  try {
    localStorage.setItem(SEEN, JSON.stringify(keep));
  } catch {
    /* worst case: the alarm shows again */
  }
};

export async function showSystemNote(title: string, body: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    // Phones only allow notifications through the service worker.
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, icon: '/favicon.svg', tag: 'nuskha-dose' });
    else new Notification(title, { body, icon: '/favicon.svg', tag: 'nuskha-dose' });
    return true;
  } catch {
    return false;
  }
}

let testRing: () => void = () => {};
export const ringTest = () => testRing();

/** Watches the clock while the site is open and rings when a dose is due. */
export function ReminderWatcher() {
  const now = useNow(10_000);
  const { slotTimes } = useSlice('settings');
  const patient = useSlice('patient');
  const { t, lang } = useT();
  const [ringing, setRinging] = useState<DoseEvent[]>([]);
  const [testing, setTesting] = useState(false);
  const busy = useRef(false);
  busy.current = ringing.length > 0 || testing;

  useEffect(() => {
    testRing = () => {
      setTesting(true);
      alarmSound();
      const say = pick(getState().settings.lang);
      void showSystemNote(
        say('Medicine time', 'Dawai ka waqt'),
        say('This is a test reminder from Nuskha.', 'Yeh Nuskha ka test reminder hai.'),
      );
    };
  }, []);

  useEffect(() => {
    if (busy.current) return;
    const seen = rung();
    const due = dayEvents(patient.meds, patient.doses, dateKey(now), slotTimes, now).filter((e) => {
      if (e.record || e.at > now) return false;
      const again = seen[e.key];
      // First ring at dose time; after "remind me later", once more when the ten minutes are over.
      return again === undefined ? now < e.at + RING_FOR : again > 0 && now >= again && now < again + RING_FOR;
    });
    if (!due.length) return;
    markRung(
      due.map((e) => e.key),
      0,
    );
    setRinging(due);
    alarmSound();
    const say = pick(getState().settings.lang);
    void showSystemNote(say('Medicine time', 'Dawai ka waqt'), due.map((e) => `${e.entry.name} ${e.entry.strength}`).join(', '));
  }, [now, patient, slotTimes]);

  if (testing)
    return (
      <Modal title={t('Test reminder', 'Test reminder')} onClose={() => setTesting(false)}>
        <p>
          {t(
            'This is how a reminder looks and sounds. If you heard nothing, turn up the volume of your phone.',
            'Reminder aisa dikhega aur aisi awaaz karega. Agar awaaz nahi aayi to phone ka volume barhayein.',
          )}
        </p>
        <div className="modal-actions">
          <button type="button" className="btn main" onClick={() => setTesting(false)}>
            {t('It works', 'Theek hai')}
          </button>
        </div>
      </Modal>
    );
  if (!ringing.length) return null;

  const close = () => setRinging([]);
  const take = () => {
    const done = ringing.map((e) => ({ key: e.key, entryId: e.entry.id }));
    takeDoses(ringing);
    popSound();
    close();
    toast(t('Marked as taken', 'Le li, likh liya'), { undo: () => undoDoses(done) });
  };

  return (
    <Modal title={t(`Medicine time, ${clock(ringing[0].at)}`, `Dawai ka waqt, ${clock(ringing[0].at)}`)} onClose={close}>
      <ul className="stack tight">
        {ringing.map((e) => {
          const m = findMed(e.entry.medId);
          return (
            <li key={e.key} className="note">
              <span className={`mini ${m?.form ?? 'tablet'}`} aria-hidden />
              <span className="grow">
                <strong>
                  {e.entry.name} {e.entry.strength}
                </strong>
                <br />
                {half(e.units)} {formWord(m?.form, e.units, lang)}
                {e.entry.food !== 'any' && `, ${FOOD_NAME[e.entry.food][lang].toLowerCase()}`}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="modal-actions">
        <button type="button" className="btn main big" onClick={take}>
          <Check size={24} aria-hidden /> {t('I took it', 'Maine le li')}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            markRung(
              ringing.map((e) => e.key),
              Date.now() + SNOOZE,
            );
            close();
            toast(t('Will ring again in 10 minutes', '10 minute baad phir yaad dilayenge'));
          }}
        >
          <Clock size={20} aria-hidden /> {t('In 10 minutes', '10 minute baad')}
        </button>
        <button
          type="button"
          className="btn quiet"
          onClick={() => {
            ringing.forEach((e) => skipDose(e));
            const done = ringing.map((e) => ({ key: e.key, entryId: e.entry.id }));
            close();
            toast(t('Dose skipped', 'Dose chhor di'), { undo: () => undoDoses(done) });
          }}
        >
          <BellRing size={20} aria-hidden /> {t('Skip this dose', 'Yeh dose chhorein')}
        </button>
      </div>
    </Modal>
  );
}
