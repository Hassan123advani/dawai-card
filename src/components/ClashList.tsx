import { Clock } from 'lucide-react';
import { useMemo } from 'react';
import { dp } from '../data/principles';
import { SLOT_NAME } from '../data/words';
import { findClashes, type Clash, type ClashInput } from '../lib/clashes';
import { clock } from '../lib/dates';
import { useT } from '../lib/i18n';
import { editMed } from '../lib/patient';
import { useSlice } from '../lib/state';
import type { MedEntry } from '../lib/types';
import { toast } from './toast';
import { Note } from './ui';

interface Props {
  meds: (ClashInput | MedEntry)[];
  /** Given on the checking screen, where medicines are not saved yet. */
  onMove?: (move: NonNullable<Clash['move']>) => void;
  compact?: boolean;
}

/** Warnings about pairs. It says what to ask, never what to stop. */
export function ClashList({ meds, onMove, compact }: Props) {
  const { t, lang } = useT();
  const { slotTimes } = useSlice('settings');
  const clashes = useMemo(() => findClashes(meds, slotTimes), [meds, slotTimes]);
  if (!clashes.length) return null;

  const move = (c: Clash) => {
    const m = c.move!;
    if (onMove) onMove(m);
    else editMed(m.id, { dose: { ...c.b.dose, [m.from]: 0, [m.to]: c.b.dose[m.from] } });
    toast(t(`${m.name} moved to ${SLOT_NAME[m.to].en.toLowerCase()}`, `${m.name} ka waqt ${SLOT_NAME[m.to].ru.toLowerCase()} kar diya`));
  };

  return (
    <section
      className="stack tight"
      aria-label={t('Things to ask about', 'Poochne wali baatein')}
      {...dp('error', 'Two medicines that clash raise a warning, with the reason and what to ask.')}
    >
      {clashes.map((c) => (
        <Note key={c.key} tone={c.kind === 'gap' ? 'warn' : 'bad'} role="alert">
          <strong>
            {c.a.name} {t('and', 'aur')} {c.b.name}
          </strong>
          <span>{c.say[lang]}</span>
          {c.move && (
            <span className="row tight">
              <button type="button" className="btn small" onClick={() => move(c)}>
                <Clock size={18} aria-hidden />
                {t(
                  `Move ${c.move.name} to ${SLOT_NAME[c.move.to].en.toLowerCase()}, ${clock(slotTimes[c.move.to])}`,
                  `${c.move.name} ka waqt ${SLOT_NAME[c.move.to].ru.toLowerCase()} ${clock(slotTimes[c.move.to])} karein`,
                )}
              </button>
              {!compact && <span className="small">{t('Check with your pharmacist first', 'Pehle pharmacist se poochein')}</span>}
            </span>
          )}
          {c.source && (
            <a className="small" href={c.source.url} target="_blank" rel="noreferrer">
              {t('Source', 'Hawala')}: {c.source.name}
            </a>
          )}
        </Note>
      ))}
      {!compact && (
        <p className="small soft">
          {t(
            'Only a few well-known pairs are checked. No warning does not mean two medicines are safe together.',
            'Sirf kuch mashhoor jore check hote hain. Warning na aane ka matlab yeh nahi ke do dawaiyan saath mehfooz hain.',
          )}
        </p>
      )}
    </section>
  );
}
