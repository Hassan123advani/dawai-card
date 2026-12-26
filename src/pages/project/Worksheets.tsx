import { Printer } from 'lucide-react';
import { printNode } from '../../components/print';
import { Note } from '../../components/ui';
import { WORKSHEETS, type Part, type Worksheet } from '../../data/worksheets';
import { useT } from '../../lib/i18n';

const STAGE_ORDER = ['Empathize', 'Define', 'Ideate', 'Prototype', 'Test'] as const;

export function Worksheets() {
  const { t } = useT();
  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>Blank worksheets</h1>
          <p>
            {t(
              'One sheet for each tool the assignment asks for. Print them, fill them by hand, and attach photos to the report.',
              'Assignment ke har tool ke liye ek sheet. Print karein, haath se bharein, aur report mein tasveer lagayein.',
            )}
          </p>
        </div>
        <button
          type="button"
          className="btn main"
          onClick={() =>
            printNode(
              'Design thinking worksheets',
              WORKSHEETS.map((w) => <Sheet key={w.id} w={w} />),
            )
          }
        >
          <Printer size={20} aria-hidden /> Print all {WORKSHEETS.length}
        </button>
      </div>
      <Note tone="warn">
        <span>
          {t(
            'Interviews come first. Do them before you show anyone this app, or their answers will be about the app and not about their life.',
            'Interview pehle aate hain. Kisi ko app dikhane se pehle interview lein, warna jawab app ke baray mein honge, un ki zindagi ke baray mein nahi.',
          )}
        </span>
      </Note>
      {STAGE_ORDER.map((stage, i) => (
        <section className="sheet flush" key={stage}>
          <div className="sheet-head">
            <h2>
              {i + 1}. {stage}
            </h2>
          </div>
          <ul className="alert-list">
            {WORKSHEETS.filter((w) => w.stage === stage).map((w) => (
              <li key={w.id} className="row">
                <span className="grow" style={{ minWidth: 'min(15rem, 100%)' }}>
                  <strong>{w.title}</strong>
                  {w.copies && <span className="soft"> ({w.copies.toLowerCase()})</span>}
                  <br />
                  <span className="small soft">{w.how}</span>
                </span>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => printNode(w.title, <Sheet w={w} />)}
                  aria-label={`Print ${w.title}`}
                >
                  <Printer size={18} aria-hidden /> Print
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

function Sheet({ w }: { w: Worksheet }) {
  return (
    <div className="doc">
      <h1>{w.title}</h1>
      <p>
        {w.stage}. {w.how}
      </p>
      {w.parts.map((p, i) => (
        <PartView key={i} p={p} />
      ))}
    </div>
  );
}

function PartView({ p }: { p: Part }) {
  if (p.kind === 'lines')
    return p.labels.map((l, i) => (
      <div className="line" key={i}>
        {l}
        <span className="fill long">&nbsp;</span>
      </div>
    ));
  if (p.kind === 'list')
    return (
      <ol>
        {p.items.map((x, i) => (
          <li key={x} className="line">
            {i + 1}. {x}
          </li>
        ))}
      </ol>
    );
  if (p.kind === 'frames')
    return (
      <div className="frames" style={{ marginTop: '5mm' }}>
        {Array.from({ length: p.count }, (_, i) => (
          <div key={i}>
            <strong>{i + 1}</strong>
            <span style={{ borderTop: '1pt solid #999' }}>{p.label}:</span>
          </div>
        ))}
      </div>
    );
  const labelled = p.rows.some(Boolean);
  return (
    <table className={p.tall}>
      <thead>
        <tr>
          {p.head.map((h, i) => (
            <th key={h} style={p.widths && { width: p.widths[i] }}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {p.rows.map((r, i) => (
          <tr key={i}>
            <td style={labelled && !p.widths ? { width: '26%' } : undefined}>{r}</td>
            {p.head.slice(1).map((h) => (
              <td key={h} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
