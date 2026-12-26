import { findMed } from '../data/medicines';
import { FOOD_NAME, pick, SLOT_NAME } from '../data/words';
import { clock, fullDate, shortDate } from '../lib/dates';
import { half } from '../lib/format';
import { lastDate } from '../lib/schedule';
import type { Lang, MedEntry, Settings } from '../lib/types';
import { SLOTS } from '../lib/types';
import { SLOT_ICON } from './Strip';

/** One page for the wall or the wallet: works for family members without a phone. */
export function DoseCard({ meds, times, lang }: { meds: MedEntry[]; times: Settings['slotTimes']; lang: Lang }) {
  const t = pick(lang);
  const slots = SLOTS.filter((s) => s !== 'evening' || meds.some((m) => m.dose.evening > 0));
  return (
    <div className="card-print">
      <h1>{t('Dose card', 'Dose card')}</h1>
      <p>{t(`Printed ${fullDate(Date.now())}`, `Print ki tareekh ${fullDate(Date.now())}`)}</p>
      <table>
        <thead>
          <tr>
            <th>{t('Medicine', 'Dawai')}</th>
            {slots.map((s) => {
              const Icon = SLOT_ICON[s];
              return (
                <th key={s}>
                  <Icon size={26} aria-hidden style={{ margin: '0 auto', display: 'block' }} />
                  {SLOT_NAME[s][lang]}
                  <div className="ur" lang="ur">
                    {SLOT_NAME[s].ur}
                  </div>
                  {clock(times[s])}
                </th>
              );
            })}
            <th>{t('Food', 'Khana')}</th>
            <th>{t('Until', 'Kab tak')}</th>
          </tr>
        </thead>
        <tbody>
          {meds.map((m) => {
            const end = lastDate(m);
            return (
              <tr key={m.id}>
                <td>
                  <strong>
                    {m.name} {m.strength}
                  </strong>
                  <br />
                  {findMed(m.medId)?.use[lang]}
                </td>
                {m.asNeeded ? (
                  <td colSpan={slots.length}>
                    {t('Only when needed', 'Sirf zaroorat par')}
                    <div className="ur" lang="ur">
                      صرف ضرورت پڑنے پر
                    </div>
                  </td>
                ) : (
                  slots.map((s) => (
                    <td key={s} className="n">
                      {m.dose[s] ? half(m.dose[s]) : '-'}
                    </td>
                  ))
                )}
                <td>
                  {FOOD_NAME[m.food][lang]}
                  <div className="ur" lang="ur">
                    {FOOD_NAME[m.food].ur}
                  </div>
                </td>
                <td>{end ? shortDate(end) : t('Ongoing', 'Jaari')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p style={{ marginTop: '6mm' }}>
        {t(
          'Made with Nuskha from a prescription. Check with your doctor or pharmacist.',
          'Nuskha se parchi ke mutabiq banaya gaya. Doctor ya pharmacist se check karein.',
        )}
      </p>
    </div>
  );
}
