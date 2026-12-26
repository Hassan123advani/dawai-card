import { ScanSearch } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Note, Switch } from '../../components/ui';
import { PRINCIPLES } from '../../data/principles';
import { setInspect, useInspect } from '../../lib/inspect';

export function Principles() {
  const go = useNavigate();
  const { on } = useInspect();
  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>Design principles in the app</h1>
          <p>All eight principles from the assignment, and where each one can be seen. The report needs at least five.</p>
        </div>
        <Switch on={on} onChange={(v) => setInspect({ on: v, only: null })}>
          Show design labels on every page
        </Switch>
      </div>

      <Note tone="info">
        <strong>How to take a labelled screenshot</strong>
        <ol className="stack tight">
          <li>1. Press "Show me" next to a line below. The page opens with only that principle labelled.</li>
          <li>2. Do the small step written in grey, if there is one.</li>
          <li>3. Press "Hide this box" (or the H key), then Windows + Shift + S on a computer, or the screenshot buttons on a phone.</li>
          <li>4. Paste the picture in the report under the principle's name, and say in your own words why it helps your users.</li>
        </ol>
      </Note>

      <div className="principles">
        {PRINCIPLES.map((p) => (
          <section className="sheet principle" key={p.key}>
            <div>
              <h2>{p.name}</h2>
              <p className="small soft">{p.means}</p>
            </div>
            <ul>
              {p.places.map((x) => (
                <li key={x.where}>
                  <span className="grow" style={{ minWidth: 'min(15rem, 100%)' }}>
                    {x.where}
                    <br />
                    <span className="small soft">{x.shot}</span>
                  </span>
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => {
                      setInspect({ on: true, only: p.key });
                      go(x.path);
                    }}
                  >
                    <ScanSearch size={18} aria-hidden /> Show me
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
