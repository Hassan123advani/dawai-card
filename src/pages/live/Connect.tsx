import { Copy, MessageCircle, Pill, Smartphone, Store } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QrCode } from '../../components/QrCode';
import { toast } from '../../components/toast';
import { useAct } from '../../components/useAct';
import { Note, Status } from '../../components/ui';
import { dp } from '../../data/principles';
import { ago } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { act, endPractice, inviteLink, lastHeard, leavePractice, startPractice } from '../../lib/live';
import { useNow, useOnline, useSlice } from '../../lib/state';

export function Connect() {
  const live = useSlice('live');
  return (
    <main id="main" className="page narrow">
      {live ? <Connected /> : <Start />}
    </main>
  );
}

function Start() {
  const { t } = useT();
  const { busy, run } = useAct();
  return (
    <>
      <div>
        <h1>{t('Connect two phones', 'Do phone jorein')}</h1>
        <p className="soft">
          {t(
            'One phone is the medical store, the other is the patient. What happens on one shows on the other in about two seconds.',
            'Ek phone medical store, doosra mareez. Ek par jo ho woh doosre par taqreeban do second mein dikhta hai.',
          )}
        </p>
      </div>
      <section className="sheet stack">
        <ol className="how" {...dp('visibility', 'Three numbered steps say what will happen and what to do next.')}>
          <li>{t('Press the button below. A code appears on this phone.', 'Neeche wala button dabayein. Is phone par ek code aayega.')}</li>
          <li>
            {t('Open the camera on the other phone and point it at the code.', 'Doosre phone ka camera kholein aur code ke samne rakhein.')}
          </li>
          <li>
            {t('Choose Medical store on one phone and Patient on the other.', 'Ek phone par Medical store chunein, doosre par Mareez.')}
          </li>
        </ol>
        <div>
          <button
            type="button"
            className="btn main big"
            aria-disabled={busy}
            onClick={() =>
              void run(async () => {
                const answer = await startPractice();
                if (answer === 'ok') return;
                toast(
                  answer === 'slow'
                    ? t(
                        'Many phones connected from here in the last hour. Try again a little later',
                        'Pichle ghante mein yahan se bohat phone juray hain. Thori der baad try karein',
                      )
                    : t('Could not connect. Check the internet and try again', 'Rabta nahi hua. Internet check karke dobara try karein'),
                  { tone: 'bad' },
                );
              })
            }
          >
            <Smartphone size={22} aria-hidden /> {busy ? t('Connecting', 'Jor rahe hain') : t('Show my code', 'Mera code dikhayein')}
          </button>
        </div>
      </section>
      <Note>
        <strong>{t('What the phones share', 'Phones kya share karte hain')}</strong>
        <span>
          {t(
            'Stock, prices, bills, customers and orders of the practice stores, starting with fresh practice data. Prescriptions, pictures and dose history always stay on each phone.',
            'Practice stores ka stock, qeematein, bill, customers aur order, naye practice data ke sath. Parchi, tasveer aur dose ka record hamesha apne hi phone par rehta hai.',
          )}
        </span>
        <span>
          {t(
            'Anyone with your code can see and change this practice, including names and phone numbers typed into it. It is deleted after 14 days without use.',
            'Jis ke paas aap ka code ho woh is practice ko dekh aur badal sakta hai, is mein likhe naam aur phone number bhi. 14 din istemal na ho to mit jati hai.',
          )}
        </span>
      </Note>
    </>
  );
}

function Connected() {
  const { t, lang } = useT();
  const live = useSlice('live')!;
  const online = useOnline();
  const now = useNow(5_000);
  const waiting = live.outbox.length;
  const others = live.phones > 1;

  return (
    <>
      <div>
        <h1>{t('Connect two phones', 'Do phone jorein')}</h1>
        <div
          className="row tight"
          style={{ marginTop: '0.5rem' }}
          role="status"
          {...dp('visibility', 'Always says how many phones are joined and when the server was last reached.')}
        >
          {online ? (
            <Status tone="ok">
              {others
                ? t(`${live.phones} phones joined`, `${live.phones} phone jur gaye`)
                : t('Ready. Waiting for the other phone', 'Tayyar. Doosre phone ka intezar')}
            </Status>
          ) : (
            <Status tone="warn">
              {waiting ? t(`No connection. ${waiting} waiting`, `Rabta nahi. ${waiting} intezar mein`) : t('No connection', 'Rabta nahi')}
            </Status>
          )}
          {lastHeard() > 0 && (
            <span className="small soft">
              {t('Checked', 'Check kiya')} {ago(lastHeard(), now, lang)}
            </span>
          )}
        </div>
      </div>
      {/* The next step comes first: the code until somebody joined, then what to use this phone for. */}
      {others ? (
        <>
          <Roles />
          <Invite another />
        </>
      ) : (
        <>
          <Invite />
          <Roles />
        </>
      )}
      <Finish />
    </>
  );
}

function Invite({ another = false }: { another?: boolean }) {
  const { t } = useT();
  const link = inviteLink(useSlice('live')!.room);
  return (
    <section
      className="sheet invite"
      {...dp('affordance', 'A square code looks like something to scan, so nobody has to type an address.')}
    >
      <QrCode text={link} label={t('Code to join from another phone', 'Doosre phone se judne ka code')} />
      <div className="stack">
        <h2>
          {another
            ? t('Add one more phone', 'Ek aur phone jorein')
            : t('Scan this with the other phone', 'Doosre phone se yeh scan karein')}
        </h2>
        <p>
          {t(
            'Open its camera, point it at the code, and press the link that appears.',
            'Us ka camera kholein, code ke samne rakhein, aur jo link aaye usay dabayein.',
          )}
        </p>
        <div className="row">
          <button
            type="button"
            className="btn small"
            onClick={() =>
              navigator.clipboard
                .writeText(link)
                .then(() => toast(t('Link copied', 'Link copy ho gaya')))
                .catch(() => toast(t('Could not copy. Use the code instead', 'Copy nahi hua. Code istemal karein'), { tone: 'bad' }))
            }
          >
            <Copy size={18} aria-hidden /> {t('Copy the link', 'Link copy karein')}
          </button>
          <a
            className="btn small"
            href={`https://wa.me/?text=${encodeURIComponent(`${t('Join my Nuskha practice', 'Meri Nuskha practice mein aayein')}: ${link}`)}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={18} aria-hidden /> {t('Send on WhatsApp', 'WhatsApp par bhejein')}
          </a>
        </div>
      </div>
    </section>
  );
}

function Roles() {
  const { t } = useT();
  return (
    <section
      className="stack"
      {...dp('hierarchy', 'The next step moves to the top: first the code, and once a phone has joined, this question.')}
    >
      <h2>{t('What is this phone?', 'Yeh phone kya hai?')}</h2>
      <div className="doors">
        <Link to="/store/billing" className="door">
          <Store size={26} aria-hidden />
          <h3>{t('The medical store', 'Medical store')}</h3>
          <p className="soft">{t('Bill, add stock, receive orders', 'Bill banayein, stock add karein, order lein')}</p>
        </Link>
        <Link to="/patient/find" className="door">
          <Pill size={26} aria-hidden />
          <h3>{t('The patient', 'Mareez')}</h3>
          <p className="soft">{t('See the stock change, keep medicines aside', 'Stock badalta dekhein, dawai rakhwayein')}</p>
        </Link>
      </div>
    </section>
  );
}

function Finish() {
  const { t } = useT();
  const { busy, run } = useAct();
  const [sure, setSure] = useState<'end' | 'fresh' | null>(null);
  const confirm = () =>
    run(async () => {
      if (sure === 'fresh') {
        await act({ type: 'reset' });
        toast(t('Every phone has fresh data', 'Har phone par naya data hai'));
      } else if (await endPractice()) toast(t('The shared practice is deleted', 'Shared practice mita di'));
      else toast(t('Could not reach the server. Try again', 'Server se rabta nahi hua. Dobara try karein'), { tone: 'bad' });
      setSure(null);
    });

  return (
    <section className="sheet stack" {...dp('error', 'Asks before anything is deleted for everyone, and says what would be lost.')}>
      <h2 className="h3">{t('Finish', 'Khatam karna')}</h2>
      {sure ? (
        <Note tone="bad">
          <strong>
            {sure === 'end'
              ? t('End it for every phone and delete all of it?', 'Sab phones ke liye khatam karein aur sab mita dein?')
              : t('Start with fresh data on every phone?', 'Har phone par naye data se shuru karein?')}
          </strong>
          <span>
            {t('Bills, orders and customers made in this practice are lost.', 'Is practice ke bill, order aur customers mit jayenge.')}
          </span>
          <span className="row">
            <button type="button" className="btn small danger" disabled={busy} onClick={() => void confirm()}>
              {sure === 'end' ? t('Yes, end it', 'Haan, khatam karein') : t('Yes, start fresh', 'Haan, naya shuru karein')}
            </button>
            <button type="button" className="btn small" onClick={() => setSure(null)}>
              {t('No, go back', 'Nahi, wapas')}
            </button>
          </span>
        </Note>
      ) : (
        <div className="row">
          <button
            type="button"
            className="btn small"
            onClick={() => {
              leavePractice();
              toast(t('This phone left. The others continue', 'Yeh phone alag ho gaya. Baqi jaari hain'));
            }}
          >
            {t('Disconnect this phone', 'Is phone ko alag karein')}
          </button>
          <button type="button" className="btn small" onClick={() => setSure('fresh')}>
            {t('Start with fresh data', 'Naye data se shuru karein')}
          </button>
          <button type="button" className="btn small danger" onClick={() => setSure('end')}>
            {t('End for everyone', 'Sab ke liye khatam karein')}
          </button>
        </div>
      )}
    </section>
  );
}
