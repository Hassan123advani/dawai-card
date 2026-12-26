import { ScanSearch, Smartphone, Store, Upload, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SlotHead } from '../components/Strip';
import { dp } from '../data/principles';
import { SLOT_NAME } from '../data/words';
import { formWord } from '../lib/format';
import { useT } from '../lib/i18n';
import { popSound } from '../lib/sound';
import { canSpeak, speak } from '../lib/speech';
import type { DoseMap, Slot } from '../lib/types';
import { doseInUrdu } from '../lib/urdu';

const SHOWN: Slot[] = ['morning', 'noon', 'night'];
const DAYS = 5;

export function Home() {
  const { t, lang } = useT();
  const [dose, setDose] = useState<DoseMap>({ morning: 1, noon: 0, evening: 0, night: 1 });
  const total = SHOWN.reduce((n, s) => n + dose[s], 0) * DAYS;

  const parts = SHOWN.filter((s) => dose[s] > 0).map((s) => {
    const n = dose[s];
    const at = { morning: 'in the morning', noon: 'at noon', evening: 'in the evening', night: 'at night' }[s];
    return lang === 'ru' ? `${SLOT_NAME[s].ru.toLowerCase()} ${n} ${formWord('tablet', n, 'ru')}` : `${n} ${at}`;
  });
  const sentence = parts.length
    ? lang === 'ru'
      ? `${parts.join(', ')}, ${DAYS} din: kul ${total} goliyan`
      : `${parts.join(', ')}, for ${DAYS} days: ${total} tablets`
    : t('No dose at any time. Press a number.', 'Koi dose nahi. Kisi number ko dabayein.');

  return (
    <main id="main">
      <section className="hero">
        <div className="hero-in">
          <div>
            <h1>{t('What does 1+0+1 mean?', '1+0+1 ka matlab kya hai?')}</h1>
            <p className="say">
              {t(
                'One in the morning, none at noon, one at night. Nuskha reads your prescription, writes every dose in plain words, reminds you, and shows which medical store has all of it.',
                'Subah ek, dopahar ko nahi, raat ko ek. Nuskha aap ki parchi parhta hai, har dose saaf alfaaz mein likhta hai, waqt par yaad dilata hai, aur batata hai ke kis medical store par poori parchi milegi.',
              )}
            </p>
            <div className="row" {...dp('visibility', 'The two things a visitor can do are named in full, and the main one is filled in.')}>
              <Link to="/patient/add" className="btn main big">
                <Upload size={22} aria-hidden />
                {t('Add my prescription', 'Meri parchi add karein')}
              </Link>
              <Link to="/store" className="btn big">
                <Store size={22} aria-hidden />
                {t('I run a medical store', 'Mera medical store hai')}
              </Link>
            </div>
          </div>

          <div className="decode">
            <div className="slip">
              <div className="med">Tab. Panadol 500 mg</div>
              <div
                className="codes"
                {...dp('affordance', 'Dashed boxes on the paper look pressable. Each press changes the dose and the strip below.')}
              >
                {SHOWN.map((s, i) => (
                  <span key={s} style={{ display: 'contents' }}>
                    {i > 0 && <span aria-hidden>+</span>}
                    <button
                      type="button"
                      onClick={() => {
                        setDose((d) => ({ ...d, [s]: (d[s] + 1) % 3 }));
                        popSound();
                      }}
                      aria-label={t(
                        `${SLOT_NAME[s].en}: ${dose[s]}. Press to change`,
                        `${SLOT_NAME[s].ru}: ${dose[s]}. Badalne ke liye dabayein`,
                      )}
                    >
                      {dose[s]}
                    </button>
                  </span>
                ))}
              </div>
            </div>
            <div className="strip" {...dp('accessibility', 'Each time of day has an icon, a word in the chosen language and Urdu script.')}>
              <div className="strip-head">
                {SHOWN.map((s) => (
                  <div key={s}>
                    <SlotHead slot={s} />
                  </div>
                ))}
              </div>
              <div className="strip-cells">
                {SHOWN.map((s) => (
                  <div className="cell" key={s}>
                    {dose[s] ? (
                      <span className="pill still" aria-hidden>
                        <span className="body" />
                        {dose[s] > 1 && <span className="times num">{dose[s]}</span>}
                      </span>
                    ) : (
                      <span className="none" aria-hidden />
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="means">
              <p aria-live="polite">{sentence}</p>
              {canSpeak() && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => speak(`پیناڈول، ${doseInUrdu(dose, 'any', 'tablet')}`, `Panadol. ${sentence}`)}
                >
                  <Volume2 size={20} aria-hidden /> {t('Listen', 'Sunein')}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="page">
        <section className="stack">
          <h2>{t('One prescription, from the paper to the counter', 'Ek parchi, kaghaz se counter tak')}</h2>
          <ol className="path">
            <li>
              <h3>{t('Photograph it', 'Tasveer lein')}</h3>
              <p>
                {t(
                  'Your phone reads the medicines, doses and days. The picture never leaves your phone.',
                  'Phone khud dawai, dose aur din parhta hai. Tasveer phone se bahar nahi jati.',
                )}
              </p>
            </li>
            <li>
              <h3>{t('Check every line', 'Har line check karein')}</h3>
              <p>
                {t(
                  'Each line of the paper sits next to what was read. Nothing is saved until you agree.',
                  'Kaghaz ki har line parhe gaye alfaaz ke sath dikhti hai. Aap ki haan ke baghair kuch save nahi hota.',
                )}
              </p>
            </li>
            <li>
              <h3>{t('Find the whole list', 'Poori parchi dhoondein')}</h3>
              <p>
                {t(
                  'Compare stores by the price of the full prescription, then keep it aside for two hours.',
                  'Stores ko poori parchi ki qeemat se compare karein, phir do ghante ke liye rakhwa lein.',
                )}
              </p>
            </li>
            <li>
              <h3>{t('The store bills it', 'Store bill banata hai')}</h3>
              <p>
                {t(
                  'The order opens at the counter. Stock goes down, the receipt prints your dose times, and patients see the new stock.',
                  'Order counter par khulta hai. Stock kam hota hai, receipt par dose ke waqt chapte hain, aur mareezon ko naya stock dikhta hai.',
                )}
              </p>
            </li>
          </ol>
        </section>

        <section className="doors" aria-label={t('Where to go', 'Kahan jana hai')}>
          <Link className="door" to="/patient">
            <Upload size={26} aria-hidden />
            <h3>{t('I am a patient, or I care for one', 'Main mareez hoon, ya kisi ka khayal rakhta hoon')}</h3>
            <p className="soft">{t('Dose times, reminders, nearby stores', 'Dose ke waqt, reminders, qareebi stores')}</p>
          </Link>
          <Link className="door" to="/store">
            <Store size={26} aria-hidden />
            <h3>{t('I work at a medical store', 'Main medical store par kaam karta hoon')}</h3>
            <p className="soft">{t('Billing, stock, expiry, customers', 'Billing, stock, expiry, customers')}</p>
          </Link>
          <Link className="door" to="/live">
            <Smartphone size={26} aria-hidden />
            <h3>{t('I have two phones here', 'Mere paas do phone hain')}</h3>
            <p className="soft">
              {t('Bill on one, watch the stock change on the other', 'Ek par bill banayein, doosre par stock badalta dekhein')}
            </p>
          </Link>
          <Link className="door" to="/project">
            <ScanSearch size={26} aria-hidden />
            <h3>{t('I am checking this project', 'Main yeh project check kar raha hoon')}</h3>
            <p className="soft">{t('Research, design principles, Form A and Form B', 'Research, design principles, Form A aur Form B')}</p>
          </Link>
        </section>
      </div>
    </main>
  );
}
