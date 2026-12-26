import { BellRing, CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { ringTest, showSystemNote } from '../../components/Reminders';
import { SLOT_ICON } from '../../components/Strip';
import { toast } from '../../components/toast';
import { Field, Note, Status, Switch } from '../../components/ui';
import { SLOT_NAME } from '../../data/words';
import { calendarFile } from '../../lib/calendar';
import { download } from '../../lib/files';
import { useT } from '../../lib/i18n';
import { isFinished, timesInOrder } from '../../lib/schedule';
import { clearPatient, DEFAULT_SETTINGS, setSettings, useSlice } from '../../lib/state';
import { SLOTS } from '../../lib/types';

type Permission = NotificationPermission | 'none';
const permission = (): Permission => ('Notification' in window ? Notification.permission : 'none');

export function RemindersPage() {
  const { t, lang } = useT();
  const { slotTimes, sound } = useSlice('settings');
  const { meds } = useSlice('patient');
  const [times, setTimes] = useState(slotTimes);
  const [allowed, setAllowed] = useState(permission);
  const [sure, setSure] = useState(false);
  const active = meds.filter((m) => !isFinished(m) && !m.asNeeded);
  const complete = SLOTS.every((s) => /^\d\d:\d\d$/.test(times[s]));
  const ordered = complete && timesInOrder(times);
  const changed = SLOTS.some((s) => times[s] !== slotTimes[s]);

  return (
    <main id="main" className="page narrow">
      <h1>{t('Reminders', 'Reminders')}</h1>

      <section className="sheet stack">
        <div>
          <h2>{t('When do you take your medicines?', 'Aap dawai kis waqt lete hain?')}</h2>
          <p className="soft">
            {t(
              'Set the times to fit your day, for example after your own meals.',
              'Waqt apne din ke mutabiq rakhein, jaise apne khane ke baad.',
            )}
          </p>
        </div>
        <div className="pair-fields" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(10.5rem, 1fr))' }}>
          {SLOTS.map((s) => {
            const Icon = SLOT_ICON[s];
            return (
              <Field
                key={s}
                label={
                  <span className="row tight">
                    <Icon size={20} aria-hidden /> {SLOT_NAME[s][lang]}{' '}
                    <span className="ur" lang="ur">
                      {SLOT_NAME[s].ur}
                    </span>
                  </span>
                }
              >
                {(f) => (
                  <input
                    {...f}
                    type="time"
                    className="input num"
                    value={times[s]}
                    onChange={(e) => setTimes({ ...times, [s]: e.target.value })}
                  />
                )}
              </Field>
            );
          })}
        </div>
        {!ordered && (
          <span className="error">
            {t('The times must go in order: morning, noon, evening, night.', 'Waqt tarteeb se hone chahiyen: subah, dopahar, shaam, raat.')}
          </span>
        )}
        <div className="row">
          <button
            type="button"
            className="btn main"
            aria-disabled={!changed || !ordered}
            onClick={() => {
              if (!changed || !ordered) return;
              setSettings({ slotTimes: times });
              toast(t('Dose times saved', 'Dose ke waqt save ho gaye'), { undo: () => (setSettings({ slotTimes }), setTimes(slotTimes)) });
            }}
          >
            {t('Save times', 'Waqt save karein')}
          </button>
          <button type="button" className="btn quiet" onClick={() => setTimes(DEFAULT_SETTINGS.slotTimes)}>
            {t('Use the usual times', 'Aam waqt rakhein')}
          </button>
        </div>
      </section>

      <section className="sheet stack">
        <h2>{t('Alarms that ring even when this page is closed', 'Alarm jo page band hone par bhi baje')}</h2>
        <p>
          {t(
            'Save this file and open it. Your phone calendar adds one alarm for every dose and rings without internet.',
            'Yeh file save karein aur kholein. Phone ka calendar har dose ka alarm laga deta hai aur internet ke baghair bhi bajta hai.',
          )}
        </p>
        <div>
          <button
            type="button"
            className="btn main"
            aria-disabled={!active.length}
            onClick={() => {
              if (!active.length) return toast(t('Add a medicine first', 'Pehle dawai add karein'), { tone: 'bad' });
              download('nuskha-medicine-times.ics', calendarFile(active, slotTimes), 'text/calendar');
              toast(t('Calendar file saved. Open it to add the alarms', 'Calendar file save ho gayi. Alarm lagane ke liye usay kholein'));
            }}
          >
            <CalendarPlus size={20} aria-hidden /> {t('Add alarms to my phone', 'Phone mein alarm lagayein')}
          </button>
        </div>
        <p className="small soft">
          {t(
            'If you change a medicine or a time later, delete the old alarms and add them again.',
            'Baad mein dawai ya waqt badlein to purane alarm hata kar dobara lagayein.',
          )}
        </p>
      </section>

      <section className="sheet stack">
        <h2>{t('While Nuskha is open', 'Jab Nuskha khula ho')}</h2>
        <div className="row between">
          <div className="grow">
            <strong>{t('Pop-up message', 'Pop-up message')}</strong>
            <br />
            {allowed === 'granted' && <Status tone="ok">{t('On', 'On')}</Status>}
            {allowed === 'denied' && (
              <Status tone="bad">{t('Blocked in your browser settings', 'Browser ki settings mein band hai')}</Status>
            )}
            {allowed === 'default' && <Status>{t('Off', 'Off')}</Status>}
            {allowed === 'none' && <Status>{t('This browser does not support it', 'Yeh browser is ko support nahi karta')}</Status>}
          </div>
          {allowed === 'default' && (
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const answer = await Notification.requestPermission();
                setAllowed(answer);
                if (answer === 'granted') void showSystemNote('Nuskha', t('Reminders are on', 'Reminders on hain'));
              }}
            >
              {t('Turn on', 'On karein')}
            </button>
          )}
        </div>
        {allowed === 'denied' && (
          <p className="small">
            {t(
              'To allow it: press the lock next to the web address, open Permissions, and allow Notifications.',
              'Kholne ke liye: web address ke sath tale (lock) ko dabayein, Permissions mein Notifications allow karein.',
            )}
          </p>
        )}
        <Switch on={sound} onChange={(on) => setSettings({ sound: on })}>
          {t('Alarm sound', 'Alarm ki awaaz')}
        </Switch>
        <div>
          <button type="button" className="btn" onClick={ringTest}>
            <BellRing size={20} aria-hidden /> {t('Test the reminder', 'Reminder test karein')}
          </button>
        </div>
      </section>

      <Note>
        <strong>{t('Your data stays on this phone', 'Aap ka data isi phone par rehta hai')}</strong>
        <span>
          {t(
            'Prescriptions, pictures and dose history are saved only in this browser. Clearing the browser deletes them.',
            'Parchi, tasveer aur dose ka record sirf is browser mein save hai. Browser saaf karne se yeh bhi mit jata hai.',
          )}
        </span>
        <span>
          {t(
            'If you connect phones, the medicines you keep aside are shared with them, with your name and phone number.',
            'Agar aap phones jorein, to jo dawai aap rakhwayein woh aap ke naam aur phone number ke sath un par bhi dikhti hai.',
          )}
        </span>
        {sure ? (
          <span className="row">
            <button
              type="button"
              className="btn small danger"
              onClick={() => {
                clearPatient();
                setSure(false);
                toast(t('Your medicines and pictures were deleted', 'Aap ki dawaiyan aur tasveerein mita di gayin'));
              }}
            >
              {t('Yes, delete everything', 'Haan, sab mitayein')}
            </button>
            <button type="button" className="btn small" onClick={() => setSure(false)}>
              {t('Keep it', 'Rehne dein')}
            </button>
          </span>
        ) : (
          <span>
            <button type="button" className="btn small" onClick={() => setSure(true)}>
              {t('Delete my data from this phone', 'Is phone se mera data mitayein')}
            </button>
          </span>
        )}
      </Note>
    </main>
  );
}
