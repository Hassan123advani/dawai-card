import { Download, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { printNode } from '../../components/print';
import { toast } from '../../components/toast';
import { Field, Modal, Note, Status } from '../../components/ui';
import { dateKey, fullDate } from '../../lib/dates';
import { downloadCsv, downloadJson } from '../../lib/files';
import { uid } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { undoable, update, useSlice } from '../../lib/state';
import type { FeedbackForm, GridKey, Score } from '../../lib/types';

export const STATEMENTS = [
  { en: 'I understood what the product is for', ru: 'Mujhe samajh aaya ke yeh kis kaam ke liye hai' },
  { en: 'I could complete the task without help', ru: 'Maine kaam kisi ki madad ke baghair kar liya' },
  { en: 'It solves a problem I really have', ru: 'Yeh meri asal mushkil hal karta hai' },
  { en: 'I would use it again', ru: 'Main isay dobara istemal karunga ya karungi' },
];
const SCALE: { score: Score; en: string; ru: string }[] = [
  { score: 1, en: 'Disagree', ru: 'Nahi' },
  { score: 2, en: 'Not sure', ru: 'Pata nahi' },
  { score: 3, en: 'Agree', ru: 'Haan' },
];
const QUESTIONS: { key: 'liked' | 'confusing' | 'change'; en: string; ru: string }[] = [
  { key: 'liked', en: 'What did you like most?', ru: 'Sab se zyada kya achha laga?' },
  { key: 'confusing', en: 'What was confusing or difficult?', ru: 'Kya samajh nahi aaya ya mushkil laga?' },
  { key: 'change', en: 'What one thing should we change?', ru: 'Ek cheez jo hum badlein?' },
];
const TASKS = [
  'Add a prescription and find out when the next dose is',
  'Find the cheapest store that has everything, and keep it aside',
  'Bill 1 strip of Panadol and give a receipt',
];

const blank = (): FeedbackForm => ({
  id: '',
  product: 'Nuskha',
  date: dateKey(),
  place: '',
  user: '',
  task: '',
  scores: [null, null, null, null],
  liked: '',
  confusing: '',
  change: '',
  consent: '',
  savedAt: 0,
});

export function Feedback() {
  const { t } = useT();
  const { feedback, grid } = useSlice('project');
  const [form, setForm] = useState<FeedbackForm | null>(null);

  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <h1>Form A: end-user feedback</h1>
          <p>
            {t(
              'One form for each real person who tried the app. The assignment needs at least 3.',
              'Har us asal shakhs ke liye ek form jis ne app try ki. Kam az kam 3 zaroori hain.',
            )}
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => printNode('Form A blank', <FormA form={null} />)}>
            <Printer size={20} aria-hidden /> Print a blank form
          </button>
          <button type="button" className="btn main" onClick={() => setForm(blank())}>
            <Plus size={20} aria-hidden /> New form
          </button>
        </div>
      </div>

      <Note tone="warn">
        <strong>{t('Only real answers from real testers', 'Sirf asal logon ke asal jawab')}</strong>
        <span>
          {t(
            'This page starts empty and the app never fills it. The assignment gives 0 for a criterion supported by invented evidence.',
            'Yeh panna khali shuru hota hai aur app isay khud kabhi nahi bharti. Banaye hue saboot par assignment mein 0 milta hai.',
          )}
        </span>
      </Note>

      <section className="sheet flush">
        <div className="sheet-head">
          <h2>
            Completed forms <Status tone={feedback.length >= 3 ? 'ok' : 'plain'}>{feedback.length} of at least 3</Status>
          </h2>
          {feedback.length > 0 && (
            <div className="row tight">
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  printNode(
                    'Form A completed',
                    feedback.map((f) => <FormA key={f.id} form={f} />),
                  )
                }
              >
                <Printer size={18} aria-hidden /> Print all
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  downloadCsv(
                    'form-a-feedback.csv',
                    [
                      'Product',
                      'Date',
                      'Place',
                      'User',
                      'Task given',
                      ...STATEMENTS.map((s) => s.en),
                      ...QUESTIONS.map((q) => q.en),
                      'Consent initials',
                    ],
                    feedback.map((f) => [
                      f.product,
                      f.date,
                      f.place,
                      f.user,
                      f.task,
                      ...f.scores,
                      f.liked,
                      f.confusing,
                      f.change,
                      f.consent,
                    ]),
                  )
                }
              >
                <Download size={18} aria-hidden /> Excel (CSV)
              </button>
              <button type="button" className="btn small" onClick={() => downloadJson('form-a-feedback.json', feedback)}>
                <Download size={18} aria-hidden /> JSON
              </button>
            </div>
          )}
        </div>
        {feedback.length ? (
          <ul className="alert-list">
            {feedback.map((f) => (
              <li key={f.id} className="row">
                <span className="grow" style={{ minWidth: 'min(13rem, 100%)' }}>
                  <strong>{f.user || 'No name'}</strong>, {fullDate(f.date)}
                  {f.place && `, ${f.place}`}
                  <br />
                  <span className="small soft">{f.task || 'No task written'}</span>
                </span>
                {!f.consent && <Status tone="warn">No initials</Status>}
                <span className="num small" title="Scores for the four statements">
                  {f.scores.map((s) => s ?? '-').join(', ')}
                </span>
                <button type="button" className="btn small" onClick={() => setForm(f)}>
                  <Pencil size={18} aria-hidden /> Open
                </button>
                <button
                  type="button"
                  className="btn quiet danger icon"
                  aria-label={`Delete the form of ${f.user || 'this user'}`}
                  onClick={() => {
                    toast('Form deleted', {
                      undo: undoable('project', (p) => ({ ...p, feedback: p.feedback.filter((x) => x.id !== f.id) })),
                    });
                  }}
                >
                  <Trash2 size={20} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            {t(
              'No forms yet. Give someone a task, watch silently, then fill the form with them.',
              'Abhi koi form nahi. Kisi ko kaam dein, khamoshi se dekhein, phir un ke sath form bharein.',
            )}
          </p>
        )}
      </section>

      <Grid grid={grid} forms={feedback} />

      {form && <FormDialog start={form} onClose={() => setForm(null)} />}
    </main>
  );
}

function FormDialog({ start, onClose }: { start: FeedbackForm; onClose: () => void }) {
  const { t, lang } = useT();
  const [f, setF] = useState(start);
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<FeedbackForm>) => setF((x) => ({ ...x, ...patch }));
  const missing = f.scores.some((s) => s === null) || !f.consent.trim();

  const save = () => {
    setTried(true);
    if (missing) return;
    const saved = { ...f, id: f.id || uid('f-'), savedAt: Date.now() };
    update('project', (p) => ({
      ...p,
      feedback: p.feedback.some((x) => x.id === saved.id) ? p.feedback.map((x) => (x.id === saved.id ? saved : x)) : [...p.feedback, saved],
    }));
    toast('Form saved');
    onClose();
  };

  const input = (key: 'product' | 'date' | 'place' | 'user', label: string, type = 'text') => (
    <Field label={label}>
      {(p) => <input {...p} type={type} className="input" value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />}
    </Field>
  );

  return (
    <Modal wide title="Form A: end-user feedback" onClose={onClose}>
      <p className="soft">
        {t('Read it aloud and write the answers if the person prefers.', 'Agar shakhs chahe to parh kar sunayein aur jawab khud likhein.')}
      </p>
      <div className="pair-fields">
        {input('product', 'Product')}
        {input('date', t('Date', 'Tareekh'), 'date')}
        {input('place', t('Place', 'Jagah'))}
        {input('user', t('User (first name or code)', 'User (pehla naam ya code)'))}
      </div>
      <Field label={t('Task given', 'Diya gaya kaam')}>
        {(p) => <input {...p} className="input" list="tasks" value={f.task} onChange={(e) => set({ task: e.target.value })} />}
      </Field>
      <datalist id="tasks">
        {TASKS.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <table className="score-table">
        <thead>
          <tr>
            <th>{t('Statement', 'Baat')}</th>
            {SCALE.map((s) => (
              <th key={s.score}>
                {s[lang]} ({s.score})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {STATEMENTS.map((s, i) => (
            <tr key={s.en}>
              <th scope="row">
                {s[lang]}
                {tried && f.scores[i] === null && <span className="error">{t('Choose one', 'Ek chunein')}</span>}
              </th>
              {SCALE.map((k) => (
                <td key={k.score}>
                  <input
                    type="radio"
                    name={`s${i}`}
                    aria-label={`${s[lang]}: ${k[lang]}`}
                    checked={f.scores[i] === k.score}
                    onChange={() => set({ scores: f.scores.map((x, j) => (j === i ? k.score : x)) })}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {QUESTIONS.map((q) => (
        <Field key={q.key} label={q[lang]}>
          {(p) => <textarea {...p} className="input" rows={2} value={f[q.key]} onChange={(e) => set({ [q.key]: e.target.value })} />}
        </Field>
      ))}
      <Field
        label={t(
          'I agree that my feedback may be used in this student project. Signature or initials:',
          'Main razi hoon ke meri raye is student project mein istemal ho. Dastakhat ya initials:',
        )}
        error={
          tried && !f.consent.trim() ? t('The tester writes this, not a group member', 'Yeh tester khud likhe, group member nahi') : null
        }
      >
        {(p) => (
          <input
            {...p}
            className="input"
            style={{ maxWidth: '16rem' }}
            maxLength={30}
            value={f.consent}
            onChange={(e) => set({ consent: e.target.value })}
          />
        )}
      </Field>
      <div className="modal-actions">
        <button type="button" className="btn main" onClick={save}>
          {t('Save the form', 'Form save karein')}
        </button>
        <button type="button" className="btn" onClick={() => printNode(`Form A ${f.user || ''}`.trim(), <FormA form={f} />)}>
          <Printer size={20} aria-hidden /> {t('Print', 'Print')}
        </button>
      </div>
    </Modal>
  );
}

/** Same wording and order as Form A in the assignment. */
function FormA({ form: f }: { form: FeedbackForm | null }) {
  const v = (s: string | undefined) => <span className="fill">{s || '\u00a0'}</span>;
  return (
    <div className="doc">
      <h1>Form A: End-user feedback</h1>
      <p>One form per user. Testers' names are optional.</p>
      <div className="line pairs">
        <span>Product:</span> {v(f?.product ?? 'Nuskha')} <span>Date:</span> {v(f ? f.date : '')} <span>Place:</span> {v(f?.place)}
      </div>
      <div className="line pairs">
        <span>User (first name or code):</span> {v(f?.user)} <span>Task given:</span> {v(f?.task)}
      </div>
      <table>
        <thead>
          <tr>
            <th>Statement</th>
            {SCALE.map((s) => (
              <th key={s.score} className="c">
                {s.en} ({s.score})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {STATEMENTS.map((s, i) => (
            <tr key={s.en}>
              <td>
                {s.en}
                <br />
                <small>{s.ru}</small>
              </td>
              {SCALE.map((k) => (
                <td key={k.score} className="c">
                  {f?.scores[i] === k.score ? 'X' : ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {QUESTIONS.map((q) => (
        <div className="line" key={q.key}>
          {q.en} <small>({q.ru})</small>
          <span className="fill long">{f?.[q.key] || '\u00a0'}</span>
        </div>
      ))}
      <div className="line pairs">
        <span>I agree that my feedback may be used in this student project. Signature or initials:</span> {v(f?.consent)}
      </div>
    </div>
  );
}

const CELLS: { key: GridKey; title: string }[] = [
  { key: 'worked', title: 'What worked' },
  { key: 'improve', title: 'What to improve' },
  { key: 'questions', title: 'Questions' },
  { key: 'ideas', title: 'New ideas' },
];

function Grid({ grid, forms }: { grid: Record<GridKey, string[]>; forms: FeedbackForm[] }) {
  const { t } = useT();
  const [draft, setDraft] = useState<Record<GridKey, string>>({ worked: '', improve: '', questions: '', ideas: '' });
  const save = (key: GridKey, list: string[]) => update('project', (p) => ({ ...p, grid: { ...p.grid, [key]: list } }));

  const fromForms = () => {
    const say = (f: FeedbackForm, text: string) => `${text.trim()} (${f.user || 'user'})`;
    const add = (key: GridKey, field: 'liked' | 'confusing' | 'change') =>
      forms
        .filter((f) => f[field].trim())
        .map((f) => say(f, f[field]))
        .filter((s) => !grid[key].includes(s));
    const next = {
      ...grid,
      worked: [...grid.worked, ...add('worked', 'liked')],
      improve: [...grid.improve, ...add('improve', 'confusing')],
      ideas: [...grid.ideas, ...add('ideas', 'change')],
    };
    const n = next.worked.length + next.improve.length + next.ideas.length - grid.worked.length - grid.improve.length - grid.ideas.length;
    update('project', (p) => ({ ...p, grid: next }));
    toast(n ? `${n} answers copied. Move or edit them as you sort` : 'Everything from the forms is already here');
  };

  return (
    <section className="stack">
      <div className="row between">
        <div>
          <h2>Feedback grid</h2>
          <p className="soft">{t('Sort what testers said into four boxes.', 'Testers ki baatein chaar khanon mein baantein.')}</p>
        </div>
        <div className="row tight">
          {forms.length > 0 && (
            <button type="button" className="btn small" onClick={fromForms}>
              Copy answers from the forms
            </button>
          )}
          <button type="button" className="btn small" onClick={() => printNode('Feedback grid', <GridDoc grid={grid} />)}>
            <Printer size={18} aria-hidden /> Print the grid
          </button>
        </div>
      </div>
      <div className="grid4">
        {CELLS.map(({ key, title }) => (
          <div className="sheet stack tight" key={key}>
            <h3>{title}</h3>
            <ul className="stack tight">
              {grid[key].map((x, i) => (
                <li key={`${x}-${i}`} className="row tight top" style={{ flexWrap: 'nowrap' }}>
                  <span className="grow">{x}</span>
                  <button
                    type="button"
                    className="btn quiet danger icon"
                    style={{ width: '2.4rem', minHeight: '2.4rem' }}
                    aria-label={`Remove: ${x}`}
                    onClick={() =>
                      save(
                        key,
                        grid[key].filter((_, j) => j !== i),
                      )
                    }
                  >
                    <Trash2 size={17} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="row tight"
              style={{ flexWrap: 'nowrap' }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft[key].trim()) return;
                save(key, [...grid[key], draft[key].trim()]);
                setDraft({ ...draft, [key]: '' });
              }}
            >
              <input
                className="input"
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                aria-label={`Add to ${title}`}
                placeholder={t('Write a note', 'Note likhein')}
              />
              <button type="submit" className="btn icon" aria-label={`Add to ${title}`}>
                <Plus size={20} aria-hidden />
              </button>
            </form>
          </div>
        ))}
      </div>
    </section>
  );
}

function GridDoc({ grid }: { grid: Record<GridKey, string[]> }) {
  const cell = (key: GridKey) => (grid[key].length ? grid[key].map((x) => <p key={x}>- {x}</p>) : '');
  return (
    <div className="doc">
      <h1>Feedback grid</h1>
      <table>
        <thead>
          <tr>
            <th>What worked</th>
            <th>What to improve</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={{ height: '90mm' }}>{cell('worked')}</td>
            <td>{cell('improve')}</td>
          </tr>
        </tbody>
      </table>
      <table>
        <thead>
          <tr>
            <th>Questions</th>
            <th>New ideas</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={{ height: '90mm' }}>{cell('questions')}</td>
            <td>{cell('ideas')}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
