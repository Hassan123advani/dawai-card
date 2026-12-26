import { Link } from 'react-router-dom';
import { Note } from '../../components/ui';
import { DIFFERENCE, EXTRAS, FINDINGS, LIMITS, RIVALS, SOURCES } from '../../data/research';

const number = Object.fromEntries(SOURCES.map((s, i) => [s.id, i + 1]));

export function Research() {
  return (
    <main id="main" className="page">
      <div>
        <h1>Research and reasons</h1>
        <p className="soft">What goes wrong between a prescription and the right dose, and what Nuskha does about it.</p>
      </div>

      <Note tone="info">
        <strong>This is desk research, not your interviews</strong>
        <span>
          It helps you ask better questions. The assignment needs at least 5 real interviews, and the problem statement must come from them.
          If people tell you something different, change the app and record what you changed.{' '}
          <Link to="/project/worksheets">Print the interview sheets</Link>
        </span>
      </Note>

      <section className="sheet">
        <h2>What the studies say, and our answer</h2>
        {FINDINGS.map((f) => (
          <div className="finding" key={f.problem}>
            <h3>{f.problem}</h3>
            <div className="stack tight">
              {f.evidence.map((e) => (
                <p key={e.text}>
                  {e.text}{' '}
                  <a href={`#source-${e.from}`} aria-label={`Source ${number[e.from]}`}>
                    [{number[e.from]}]
                  </a>
                </p>
              ))}
            </div>
            <p>
              <strong>In the app:</strong> {f.answer} <Link to={f.see}>Open it</Link>
            </p>
          </div>
        ))}
      </section>

      <section className="sheet flush">
        <div className="sheet-head">
          <h2>Features we added to the first idea</h2>
        </div>
        <table className="table stackable">
          <thead>
            <tr>
              <th>Feature</th>
              <th>The mistake it prevents</th>
              <th>
                <span className="sr">Link</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {EXTRAS.map((x) => (
              <tr key={x.name}>
                <td className="lead strong">{x.name}</td>
                <td data-label="">{x.prevents}</td>
                <td className="right">
                  <Link to={x.see}>Open</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="sheet stack">
        <h2>Compared with what exists</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>What it does well</th>
                <th>What it leaves open</th>
              </tr>
            </thead>
            <tbody>
              {RIVALS.map((r) => (
                <tr key={r.name}>
                  <td className="strong">
                    <a href={r.url} target="_blank" rel="noreferrer">
                      {r.name}
                    </a>
                  </td>
                  <td>{r.good}</td>
                  <td>{r.missing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          <strong>What is different here.</strong> {DIFFERENCE}
        </p>
        <p className="small soft">Based on their public pages in December 2026. Products change, so check again before you submit.</p>
      </section>

      <section className="sheet prose">
        <h2>What this prototype cannot do</h2>
        <ul className="stack tight">
          {LIMITS.map((l) => (
            <li key={l} style={{ listStyle: 'disc', marginLeft: '1.2rem' }}>
              {l}
            </li>
          ))}
        </ul>
      </section>

      <section className="sheet prose">
        <h2>Sources</h2>
        <p className="small soft">Medical studies were found through PubMed. Links go to the original articles.</p>
        <ol className="stack tight">
          {SOURCES.map((s, i) => (
            <li key={s.id} id={`source-${s.id}`} style={{ scrollMarginTop: '6rem' }}>
              <span className="num">[{i + 1}]</span> {s.text}{' '}
              <a href={s.url} target="_blank" rel="noreferrer" style={{ overflowWrap: 'anywhere' }}>
                {s.url}
              </a>
              {s.pubmed && ' (PubMed)'}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
