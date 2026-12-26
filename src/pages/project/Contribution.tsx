import { Download, Printer, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { printNode } from '../../components/print';
import { toast } from '../../components/toast';
import { Field, Note, Status } from '../../components/ui';
import { downloadCsv, downloadJson } from '../../lib/files';
import { useT } from '../../lib/i18n';
import { emptyContribution, STAGES, undoable, update, useSlice } from '../../lib/state';
import type { ContributionForm } from '../../lib/types';

export const shareTotal = (f: ContributionForm) => f.members.reduce((n, m) => n + (Number(m.share) || 0), 0);

export function Contribution() {
  const { t } = useT();
  const form = useSlice('project').contribution;
  const [sure, setSure] = useState(false);
  const total = shareTotal(form);
  const written = form.members.some((m) => m.share);

  const set = (i: number, patch: Partial<ContributionForm['members'][number]>) =>
    update('project', (p) => ({
      ...p,
      contribution: { members: p.contribution.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) },
    }));

  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>Form B: individual contribution</h1>
          <p>
            {t(
              'Write what each member really did. It saves as you type.',
              'Likhein ke har member ne asal mein kya kiya. Likhte hi save hota hai.',
            )}
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => printNode('Form B blank', <FormB form={emptyContribution()} />)}>
            <Printer size={20} aria-hidden /> Print a blank form
          </button>
          <button type="button" className="btn main" onClick={() => printNode('Form B contribution', <FormB form={form} />)}>
            <Printer size={20} aria-hidden /> Print to sign
          </button>
        </div>
      </div>

      <Note>
        <span>
          {t(
            'Signatures are done by hand on the printed page. A member who disagrees should tell the instructor privately.',
            'Dastakhat print kiye hue kaghaz par haath se hote hain. Jo member razi na ho woh teacher ko alag se bataye.',
          )}
        </span>
      </Note>

      <div className="members">
        {form.members.map((m, i) => (
          <section className="sheet stack" key={i}>
            <Field label={`Member ${i + 1}: name and ID`}>
              {(p) => <input {...p} className="input" value={m.name} onChange={(e) => set(i, { name: e.target.value })} />}
            </Field>
            {STAGES.map((s) => (
              <Field key={s} label={s}>
                {(p) => (
                  <textarea
                    {...p}
                    className="input"
                    rows={2}
                    value={m.stages[s] ?? ''}
                    onChange={(e) => set(i, { stages: { ...m.stages, [s]: e.target.value } })}
                  />
                )}
              </Field>
            ))}
            <Field label="Share of total work (%)">
              {(p) => (
                <input
                  {...p}
                  className="input num"
                  style={{ width: '7rem' }}
                  inputMode="numeric"
                  value={m.share}
                  onChange={(e) => set(i, { share: e.target.value.replace(/\D/g, '').slice(0, 3) })}
                />
              )}
            </Field>
          </section>
        ))}
      </div>

      <div className="sheet row between">
        {written ? (
          <Status tone={total === 100 ? 'ok' : 'warn'}>
            {total === 100 ? 'The three shares add up to 100%' : `The shares add up to ${total}%. They should be 100%`}
          </Status>
        ) : (
          <span className="soft">Write the three shares. They should add up to 100%.</span>
        )}
        <div className="row tight">
          <button
            type="button"
            className="btn small"
            onClick={() =>
              downloadCsv(
                'form-b-contribution.csv',
                ['Stage', ...form.members.map((m, i) => m.name || `Member ${i + 1}`)],
                [
                  ...STAGES.map((s) => [s, ...form.members.map((m) => m.stages[s] ?? '')]),
                  ['Share of total work (%)', ...form.members.map((m) => m.share)],
                ],
              )
            }
          >
            <Download size={18} aria-hidden /> Excel (CSV)
          </button>
          <button type="button" className="btn small" onClick={() => downloadJson('form-b-contribution.json', form)}>
            <Download size={18} aria-hidden /> JSON
          </button>
          {sure ? (
            <button
              type="button"
              className="btn small danger"
              onClick={() => {
                const undo = undoable('project', (p) => ({ ...p, contribution: emptyContribution() }));
                setSure(false);
                toast('Form B is empty again', { undo });
              }}
            >
              Yes, clear it
            </button>
          ) : (
            <button type="button" className="btn quiet small" onClick={() => setSure(true)}>
              <RotateCcw size={18} aria-hidden /> Clear
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

/** Same table as Form B in the assignment. */
function FormB({ form }: { form: ContributionForm }) {
  return (
    <div className="doc">
      <h1>Form B: Individual contribution</h1>
      <p>Describe what each member actually did, then sign. A member who disagrees should tell the instructor privately.</p>
      <table className="tall">
        <thead>
          <tr>
            <th style={{ width: '20%' }}>Stage</th>
            {form.members.map((m, i) => (
              <th key={i}>
                Member {i + 1}: {m.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {STAGES.map((s) => (
            <tr key={s}>
              <td>{s}</td>
              {form.members.map((m, i) => (
                <td key={i}>{m.stages[s]}</td>
              ))}
            </tr>
          ))}
          <tr>
            <td>Share of total work (%)</td>
            {form.members.map((m, i) => (
              <td key={i}>{m.share && `${m.share}%`}</td>
            ))}
          </tr>
          <tr>
            <td>Signature</td>
            <td />
            <td />
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}
