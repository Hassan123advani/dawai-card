import { Link } from 'react-router-dom';
import { Status } from '../../components/ui';
import { CHECKLIST, type CheckItem } from '../../data/checklist';
import { useT } from '../../lib/i18n';
import { STAGES, update, useSlice } from '../../lib/state';
import { shareTotal } from './Contribution';

export function Checklist() {
  const { t } = useT();
  const { checklist, feedback, contribution } = useSlice('project');
  const formB =
    contribution.members.every((m) => m.name.trim() && STAGES.every((s) => m.stages[s]?.trim())) && shareTotal(contribution) === 100;
  const isDone = (i: CheckItem) =>
    i.done === 'app' ? true : i.auto === 'feedback3' ? feedback.length >= 3 : i.auto === 'formB' ? formB : Boolean(checklist[i.id]);
  const all = CHECKLIST.flatMap((g) => g.items);
  const done = all.filter(isDone).length;

  return (
    <main id="main" className="page narrow">
      <div>
        <h1>{t('What to submit on 29 December', '29 December ko kya jama karna hai')}</h1>
        <p className="soft num">
          {done} {t('of', 'mukammal, kul')} {all.length} {t('done', '')}
        </p>
      </div>
      {CHECKLIST.map((g) => (
        <section className="sheet flush" key={g.group}>
          <div className="sheet-head">
            <h2 style={{ fontSize: 'var(--l)' }}>{g.group}</h2>
            <Status tone={g.items.every(isDone) ? 'ok' : 'plain'}>{g.marks}</Status>
          </div>
          <ul className="checks">
            {g.items.map((i) => {
              const auto = Boolean(i.auto || i.done);
              return (
                <li key={i.id}>
                  <label className="tick">
                    <input
                      type="checkbox"
                      checked={isDone(i)}
                      disabled={auto}
                      onChange={(e) => update('project', (p) => ({ ...p, checklist: { ...p.checklist, [i.id]: e.target.checked } }))}
                    />
                    <span>
                      {i.text}
                      {i.auto === 'feedback3' && (
                        <>
                          {' '}
                          <Link to="/project/feedback">{feedback.length} of 3 saved</Link>
                        </>
                      )}
                      {i.auto === 'formB' && !formB && (
                        <>
                          {' '}
                          <Link to="/project/contribution">Fill it</Link>
                        </>
                      )}
                      {i.id === 'p2' && (
                        <>
                          {' '}
                          <Link to="/project/principles">Take the screenshots</Link>
                        </>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
