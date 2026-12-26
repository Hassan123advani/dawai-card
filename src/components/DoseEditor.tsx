import { SLOT_NAME } from '../data/words';
import { half } from '../lib/format';
import { useT } from '../lib/i18n';
import type { DoseMap, Slot } from '../lib/types';
import { SLOTS } from '../lib/types';
import { SLOT_ICON } from './Strip';
import { Stepper } from './ui';

/** Buttons instead of typing, so "1O1" or "11" can never be entered as a dose. */
export function DoseEditor({ dose, onChange, showEvening }: { dose: DoseMap; onChange: (d: DoseMap) => void; showEvening?: boolean }) {
  const { lang } = useT();
  const slots: Slot[] = showEvening || dose.evening ? SLOTS : ['morning', 'noon', 'night'];
  return (
    <div className="dose-edit">
      {slots.map((s) => {
        const Icon = SLOT_ICON[s];
        return (
          <div className="one" key={s}>
            <span>
              <Icon size={18} aria-hidden /> {SLOT_NAME[s][lang]}
              <span className="ur" lang="ur" aria-hidden>
                {SLOT_NAME[s].ur}
              </span>
            </span>
            <Stepper
              label={SLOT_NAME[s][lang]}
              value={dose[s]}
              halves
              max={4}
              show={half}
              onChange={(n) => onChange({ ...dose, [s]: n })}
            />
          </div>
        );
      })}
    </div>
  );
}
