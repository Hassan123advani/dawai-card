import { Check, CloudSun, Minus, Moon, Sun, Sunrise } from 'lucide-react';
import { findMed } from '../data/medicines';
import { dp } from '../data/principles';
import { SLOT_NAME } from '../data/words';
import { clock } from '../lib/dates';
import { formWord, half } from '../lib/format';
import { useT } from '../lib/i18n';
import { useSlice } from '../lib/state';
import type { DoseEvent } from '../lib/schedule';
import type { Form, MedEntry, Settings, Slot } from '../lib/types';

export const SLOT_ICON: Record<Slot, typeof Sun> = { morning: Sunrise, noon: Sun, evening: CloudSun, night: Moon };

export function SlotHead({ slot, time }: { slot: Slot; time?: string }) {
  const { lang } = useT();
  const Icon = SLOT_ICON[slot];
  return (
    <div className="slot">
      <Icon size={24} aria-hidden />
      <strong>{SLOT_NAME[slot][lang]}</strong>
      <span className="ur" lang="ur">
        {SLOT_NAME[slot].ur}
      </span>
      {time && <span className="small soft num">{clock(time)}</span>}
    </div>
  );
}

export function PillFace({ form, units, state }: { form: Form | undefined; units: number; state: DoseEvent['status'] }) {
  if (state === 'taken') return <Check size={30} strokeWidth={3.5} aria-hidden />;
  if (state === 'skipped') return <Minus size={28} strokeWidth={3} aria-hidden />;
  return (
    <>
      <span className="body" aria-hidden />
      {units !== 1 && (
        <span className="times num" aria-hidden>
          {half(units)}
        </span>
      )}
      <span className="sr">{form}</span>
    </>
  );
}

/** The day as a medicine strip. Each row reads left to right like the doctor's 1+0+1. */
export function Strip({
  events,
  slots,
  times,
  onPress,
}: {
  events: DoseEvent[];
  slots: Slot[];
  times: Settings['slotTimes'];
  onPress: (e: DoseEvent) => void;
}) {
  const { t, lang } = useT();
  // Same order as the prescription, not the order of the clock, so a medicine keeps its place all day.
  const all = useSlice('patient').meds;
  const meds: MedEntry[] = all.filter((m) => events.some((e) => e.entry.id === m.id));
  const tag = (e: DoseEvent) => {
    if (e.status === 'taken') return <span className="tag ok num">{clock(e.record!.at)}</span>;
    if (e.status === 'skipped') return <span className="tag">{t('Skipped', 'Chhori')}</span>;
    if (e.status === 'late') return <span className="tag warn">{t('Not taken', 'Nahi li')}</span>;
    if (e.status === 'due') return <span className="tag now">{t('Now', 'Abhi')}</span>;
    return null;
  };
  const sayStatus = {
    taken: t('taken', 'le li'),
    skipped: t('skipped', 'chhor di'),
    late: t('not taken yet', 'abhi tak nahi li'),
    due: t('due now', 'abhi leni hai'),
    later: t('for later', 'baad mein'),
  };

  return (
    <div className="strip" style={{ ['--cols' as string]: slots.length }}>
      <div
        className="strip-head"
        {...dp('accessibility', 'Every time of day has an icon, a word in the chosen language, Urdu script and the clock time.')}
      >
        <div className="corner" />
        {slots.map((s) => (
          <div key={s}>
            <SlotHead slot={s} time={times[s]} />
          </div>
        ))}
      </div>
      {meds.map((m) => {
        const info = findMed(m.medId);
        return (
          <div className="strip-row" key={m.id}>
            <div className="what">
              <strong>
                {m.name} {m.strength}
              </strong>
              {info && <span className="small soft">{info.use[lang]}</span>}
            </div>
            {slots.map((s) => {
              const e = events.find((x) => x.entry.id === m.id && x.slot === s);
              if (!e)
                return (
                  <div className="cell" key={s}>
                    <span className="none" aria-hidden />
                    <span className="sr">{t(`No ${m.name} at this time`, `Is waqt ${m.name} nahi leni`)}</span>
                  </div>
                );
              return (
                <div className="cell" key={s}>
                  <button
                    type="button"
                    className={`pill ${info?.form ?? 'tablet'} ${e.status}`}
                    onClick={() => onPress(e)}
                    aria-label={`${m.name} ${m.strength}, ${SLOT_NAME[s][lang]}, ${half(e.units)} ${formWord(info?.form, e.units, lang)}, ${sayStatus[e.status]}`}
                  >
                    <PillFace form={info?.form} units={e.units} state={e.status} />
                  </button>
                  {tag(e)}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
