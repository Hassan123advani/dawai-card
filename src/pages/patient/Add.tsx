import { ArrowRight, Bell, Camera, Check, ImageUp, MapPin, PenLine, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClashList } from '../../components/ClashList';
import { DoseEditor } from '../../components/DoseEditor';
import { MedicineSearch } from '../../components/MedicineSearch';
import { SLOT_ICON } from '../../components/Strip';
import { toast } from '../../components/toast';
import { Choice, Field, Modal, Note, Status } from '../../components/ui';
import { findMed, medName } from '../../data/medicines';
import { dp } from '../../data/principles';
import { FOOD_NAME, SLOT_NAME } from '../../data/words';
import { clock } from '../../lib/dates';
import { formWord, half, inStrips, uid } from '../../lib/format';
import { buyable } from '../../lib/inventory';
import { useT } from '../../lib/i18n';
import { cropLine, readImage, smallCopy, toCanvas } from '../../lib/ocr';
import { optionLabel, readPrescription, rowSure, type ReadRow } from '../../lib/parse';
import { editMed, saveMeds } from '../../lib/patient';
import { drawSample, SAMPLES, type Sample } from '../../lib/samplePaper';
import { activeSlots, courseUnits, EMPTY_DOSE, isFinished, notation, perDay } from '../../lib/schedule';
import { useSlice } from '../../lib/state';
import type { MedEntry, Prescription } from '../../lib/types';

interface Row extends Omit<ReadRow, 'box'> {
  id: string;
  crop: string | null;
  text: string;
  ongoing: boolean;
  evening: boolean;
  agreed: boolean;
  tried: boolean;
}

type Step = 'picture' | 'reading' | 'check' | 'count' | 'saved';

const blankRow = (): Row => ({
  id: uid('r-'),
  raw: '',
  crop: null,
  medId: null,
  name: '',
  strength: '',
  text: '',
  dose: { ...EMPTY_DOSE },
  food: 'any',
  asNeeded: false,
  days: null,
  sure: { name: 'clear', dose: 'clear', days: 'clear' },
  others: [],
  strengthClash: null,
  ongoing: false,
  evening: false,
  agreed: false,
  tried: false,
});

const problems = (r: Row) => ({
  name: r.text.trim().length < 2,
  dose: !r.asNeeded && perDay(r.dose) === 0,
  days: !r.asNeeded && !r.ongoing && !(r.days && r.days >= 1 && r.days <= 365),
});
const ready = (r: Row) => !Object.values(problems(r)).some(Boolean);

export function Add() {
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const [step, setStep] = useState<Step>('picture');
  const [rows, setRows] = useState<Row[]>([]);
  const [paper, setPaper] = useState<Omit<Prescription, 'id' | 'createdAt'> | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [have, setHave] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState<MedEntry[]>([]);
  const run = useRef(0);

  const read = async (picture: HTMLCanvasElement, source: Prescription['source']) => {
    const mine = ++run.current;
    setProblem(null);
    setProgress(0.03);
    setPreview(smallCopy(picture));
    setStep('reading');
    try {
      const lines = await readImage(picture, (n) => mine === run.current && setProgress(n));
      if (mine !== run.current) return;
      const found = readPrescription(lines).map((r): Row => {
        const { box, ...rest } = r;
        return {
          ...blankRow(),
          ...rest,
          crop: box && cropLine(picture, box),
          text: r.medId ? optionLabel(r.medId) : `${r.name} ${r.strength}`.trim(),
          evening: r.dose.evening > 0,
        };
      });
      setPaper({ source, image: smallCopy(picture) });
      if (!found.length) {
        setProblem(
          t(
            'No medicine could be read from this picture. Try again in better light with the paper flat, or type the medicines yourself.',
            'Is tasveer se koi dawai parhi nahi ja saki. Achhi roshni mein, kaghaz seedha rakh kar dobara try karein, ya khud likh lein.',
          ),
        );
        setStep('picture');
        return;
      }
      setRows(found);
      setStep('check');
    } catch {
      if (mine !== run.current) return;
      setProblem(
        navigator.onLine
          ? t(
              'The picture could not be read on this device. You can type the medicines yourself.',
              'Is phone par tasveer parhi nahi ja saki. Aap dawaiyan khud likh sakte hain.',
            )
          : t(
              'The reader is not on this phone yet. Connect to the internet once, or type the medicines yourself.',
              'Reader abhi is phone mein nahi hai. Ek dafa internet se jurein, ya dawaiyan khud likh lein.',
            ),
      );
      setStep('picture');
    }
  };

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      await read(await toCanvas(file), 'photo');
    } catch {
      setProblem(t('This file is not a picture. Choose a photo (JPG or PNG).', 'Yeh file tasveer nahi hai. Photo (JPG ya PNG) chunein.'));
    }
  };
  const openSample = async (s: Sample) => read(await drawSample(s), 'sample');

  const asked = params.get('sample');
  useEffect(() => {
    const s = SAMPLES.find((x) => x.id === asked);
    if (!s) return;
    setParams({}, { replace: true });
    void openSample(s);
    // Runs once for the link that brought the person here.
  }, [asked]);

  const typeByHand = () => {
    run.current++;
    setProblem(null);
    setPaper(null);
    setRows([blankRow()]);
    setStep('check');
  };

  const change = (id: string, patch: Partial<Row>) =>
    setRows((list) => list.map((r) => (r.id === id ? { ...r, agreed: false, ...patch } : r)));

  const toCount = () => {
    const open = rows.find((r) => !r.agreed);
    if (!rows.length) return toast(t('Add at least one medicine', 'Kam az kam ek dawai add karein'), { tone: 'bad' });
    if (open) {
      document.getElementById(open.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return toast(t('Compare this medicine with the paper first', 'Pehle is dawai ko parchi se milayein'), { tone: 'bad' });
    }
    setStep('count');
    window.scrollTo(0, 0);
  };

  const finish = () => {
    const entries = saveMeds(
      rows.map((r) => {
        const m = findMed(r.medId);
        return {
          medId: r.medId,
          name: m?.brand ?? r.text.trim(),
          strength: m?.strength ?? '',
          dose: r.asNeeded ? { ...EMPTY_DOSE } : r.dose,
          food: r.food,
          asNeeded: r.asNeeded,
          days: r.ongoing || r.asNeeded ? null : r.days,
          have: have[r.id] ?? 0,
        };
      }),
      paper ?? { source: 'typed', image: null },
    );
    setSaved(entries);
    setStep('saved');
    window.scrollTo(0, 0);
    toast(t(`${entries.length} ${entries.length === 1 ? 'medicine' : 'medicines'} saved`, `${entries.length} dawaiyan save ho gayin`));
  };

  const at = { picture: 0, reading: 0, check: 1, count: 2, saved: 3 }[step];
  const names = [t('Picture', 'Tasveer'), t('Check', 'Check'), t('How many', 'Kitni chahiyen'), t('Saved', 'Save')];

  return (
    <main id="main" className="page narrow">
      <div className="stack">
        <h1>{t('Add a prescription', 'Parchi add karein')}</h1>
        <ol className="steps" {...dp('visibility', 'Four numbered steps show where you are and what is left.')}>
          {names.map((n, i) => (
            <li key={n} className={i < at || step === 'saved' ? 'done' : i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>
              <span>{n}</span>
            </li>
          ))}
        </ol>
      </div>

      {step === 'picture' && <Picture problem={problem} onFile={openFile} onSample={openSample} onType={typeByHand} />}

      {step === 'reading' && (
        <section className="reading" {...dp('feedback', 'A moving line and a bar show that the paper is being read.')}>
          {preview && (
            <div className="frame">
              <img src={preview} alt={t('Your prescription', 'Aap ki parchi')} />
            </div>
          )}
          <p className="strong" role="status">
            {progress < 0.2
              ? t(
                  'Getting the reader ready. Only the first time takes longer',
                  'Reader tayyar ho raha hai. Sirf pehli dafa zyada waqt lagta hai',
                )
              : t('Reading the paper', 'Parchi parhi ja rahi hai')}{' '}
            <span className="num">{Math.round(progress * 100)}%</span>
          </p>
          <div
            className="progress"
            role="progressbar"
            aria-label={t('Reading', 'Parhna')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <i style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="soft small">
            {t(
              'This happens on your phone. The picture is not sent anywhere.',
              'Yeh kaam aap ke phone par ho raha hai. Tasveer kahin nahi bheji jati.',
            )}
          </p>
          <button type="button" className="btn quiet" onClick={typeByHand}>
            {t('Stop, I will type it', 'Rukein, main khud likhunga')}
          </button>
        </section>
      )}

      {step === 'check' && (
        <CheckStep
          rows={rows}
          setRows={setRows}
          change={change}
          image={paper?.image ?? null}
          onNext={toCount}
          onBack={() => setStep('picture')}
        />
      )}

      {step === 'count' && <CountStep rows={rows} have={have} setHave={setHave} onBack={() => setStep('check')} onSave={finish} />}

      {step === 'saved' && <Saved meds={saved} onAgain={() => (setRows([]), setPaper(null), setHave({}), setStep('picture'))} />}
    </main>
  );
}

function Picture({
  problem,
  onFile,
  onSample,
  onType,
}: {
  problem: string | null;
  onFile: (f: File | undefined) => void;
  onSample: (s: Sample) => void;
  onType: () => void;
}) {
  const { t, lang } = useT();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [looks, setLooks] = useState<Record<string, string>>({});
  const touch = useMemo(() => matchMedia('(pointer: coarse)').matches, []);

  useEffect(() => {
    let live = true;
    void Promise.all(SAMPLES.map(async (s) => [s.id, smallCopy(await drawSample(s), 480)] as const)).then(
      (list) => live && setLooks(Object.fromEntries(list)),
    );
    return () => {
      live = false;
    };
  }, []);

  return (
    <>
      {problem && (
        <Note tone="bad" role="alert">
          <span>{problem}</span>
        </Note>
      )}
      <div
        className={`drop ${over ? 'over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onFile(e.dataTransfer.files[0]);
        }}
      >
        <h2>{t('Show the paper from the doctor', 'Doctor ki parchi dikhayein')}</h2>
        <p>
          {t(
            'Keep the paper flat, in good light, with all lines inside the picture.',
            'Kaghaz seedha rakhein, roshni achhi ho, aur saari lines tasveer mein aayein.',
          )}
        </p>
        <div className="row" style={{ justifyContent: 'center' }}>
          {touch && (
            <button type="button" className="btn main big" onClick={() => camera.current?.click()}>
              <Camera size={24} aria-hidden /> {t('Take a photo', 'Tasveer lein')}
            </button>
          )}
          <button type="button" className={`btn big ${touch ? '' : 'main'}`} onClick={() => gallery.current?.click()}>
            <ImageUp size={24} aria-hidden /> {t('Choose a picture', 'Tasveer chunein')}
          </button>
        </div>
        {!touch && <p className="soft small">{t('You can also drop a picture here.', 'Tasveer yahan khench kar bhi la sakte hain.')}</p>}
        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => (onFile(e.target.files?.[0]), (e.target.value = ''))}
        />
        <input
          ref={gallery}
          type="file"
          accept="image/*"
          hidden
          data-testid="picture"
          onChange={(e) => (onFile(e.target.files?.[0]), (e.target.value = ''))}
        />
        <button type="button" className="btn quiet" onClick={onType}>
          <PenLine size={20} aria-hidden /> {t('Type the medicines instead', 'Dawaiyan khud likhein')}
        </button>
      </div>

      <section className="stack">
        <div>
          <h2>{t('Or try with a practice paper', 'Ya practice parchi se try karein')}</h2>
          <p className="soft">
            {t(
              'Made up for testing. Read by the same reader as your own photo.',
              'Test ke liye banayi gayi. Isay bhi wohi reader parhta hai jo aap ki tasveer ko.',
            )}
          </p>
        </div>
        <div className="papers">
          {SAMPLES.map((s) => (
            <button type="button" key={s.id} className="paper-pick" onClick={() => onSample(s)}>
              <span
                className="look"
                style={looks[s.id] ? { backgroundImage: `url(${looks[s.id]})`, backgroundPosition: '0 58%' } : undefined}
              />
              <span className="text">
                <strong>{s.title[lang]}</strong>
                <span className="small soft">{s.note[lang]}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <Note>
        <span>
          {t(
            'Neat or printed writing reads well. Fast handwriting often does not, so you will check and correct every line before anything is saved.',
            'Saaf ya print ki hui likhai achhi parhi jati hai. Tez haath ki likhai aksar nahi, is liye save hone se pehle aap har line check aur theek karenge.',
          )}
        </span>
      </Note>
    </>
  );
}

const SURE_TONE = { clear: 'ok', check: 'warn', unsure: 'bad' } as const;

function CheckStep({
  rows,
  setRows,
  change,
  image,
  onNext,
  onBack,
}: {
  rows: Row[];
  setRows: Dispatch<SetStateAction<Row[]>>;
  change: (id: string, patch: Partial<Row>) => void;
  image: string | null;
  onNext: () => void;
  onBack: () => void;
}) {
  const { t } = useT();
  const { meds } = useSlice('patient');
  const [whole, setWhole] = useState(false);
  const left = rows.filter((r) => !r.agreed).length;
  const current = meds.filter((m) => !isFinished(m));
  const forClash = rows
    .filter((r) => r.medId)
    .map((r) => ({ id: r.id, medId: r.medId, name: findMed(r.medId)!.brand, dose: r.dose, asNeeded: r.asNeeded }));

  return (
    <>
      <div className="row between">
        <p>
          <strong>{t('Compare each medicine with the paper.', 'Har dawai ko parchi se milayein.')}</strong>{' '}
          {t('The reading can be wrong. The paper is always right.', 'Parhne mein ghalti ho sakti hai. Parchi hamesha sahi hai.')}
        </p>
        {image && (
          <button type="button" className="btn small" onClick={() => setWhole(true)}>
            {t('See the whole paper', 'Poori parchi dekhein')}
          </button>
        )}
      </div>

      <ClashList
        meds={[...forClash, ...current]}
        onMove={(m) => {
          const row = rows.find((r) => r.id === m.id);
          if (row) change(m.id, { dose: { ...row.dose, [m.from]: 0, [m.to]: row.dose[m.from] }, agreed: row.agreed });
          else {
            const saved = current.find((x) => x.id === m.id)!;
            editMed(m.id, { dose: { ...saved.dose, [m.from]: 0, [m.to]: saved.dose[m.from] } });
          }
        }}
      />

      <div
        className="stack"
        {...dp(
          'error',
          'The cut-out from the paper sits above what was read. Unsure fields are amber, and every medicine must be agreed before saving.',
        )}
      >
        {rows.map((r, i) => (
          <CheckRow
            key={r.id}
            row={r}
            n={i + 1}
            change={(p) => change(r.id, p)}
            onRemove={() => {
              const at = rows.indexOf(r);
              setRows((list) => list.filter((x) => x.id !== r.id));
              toast(t(`${r.text || 'Row'} removed`, `${r.text || 'Line'} hata di`), {
                undo: () => setRows((list) => [...list.slice(0, at), r, ...list.slice(at)]),
              });
            }}
          />
        ))}
      </div>

      <div className="row between">
        <button type="button" className="btn" onClick={() => setRows((list) => [...list, blankRow()])}>
          <Plus size={20} aria-hidden /> {t('Add a missing medicine', 'Reh gayi dawai add karein')}
        </button>
        <button type="button" className="btn quiet" onClick={onBack}>
          {t('Use another picture', 'Doosri tasveer lein')}
        </button>
      </div>

      <div className="sheet row between">
        <p className="strong" role="status">
          {left
            ? t(`${left} left to check`, `${left} check karni baqi`)
            : t('All medicines match the paper', 'Sab dawaiyan parchi se mil gayin')}
        </p>
        <button type="button" className={`btn big ${left ? '' : 'main'}`} onClick={onNext}>
          {t('Continue', 'Aage barhein')} <ArrowRight size={22} aria-hidden />
        </button>
      </div>

      {whole && image && (
        <Modal wide title={t('Your prescription', 'Aap ki parchi')} onClose={() => setWhole(false)}>
          <img src={image} alt={t('The whole prescription', 'Poori parchi')} />
        </Modal>
      )}
    </>
  );
}

function CheckRow({ row: r, n, change, onRemove }: { row: Row; n: number; change: (p: Partial<Row>) => void; onRemove: () => void }) {
  const { t, lang } = useT();
  const bad = problems(r);
  const sure = rowSure({ sure: r.sure, asNeeded: r.asNeeded });
  const typed = !r.crop;
  const m = findMed(r.medId);
  const label = {
    clear: t('Read clearly', 'Saaf parhi gayi'),
    check: t('Please check', 'Zara check karein'),
    unsure: t('Not sure', 'Yaqeen nahi'),
  }[sure];
  const mark = (k: keyof Row['sure']) => (r.sure[k] === 'clear' ? '' : 'check');
  const [open, setOpen] = useState(typed || sure !== 'clear');
  const compact = r.agreed || !open;

  return (
    <article id={r.id} className={`check-row ${r.agreed ? 'ok' : sure !== 'clear' ? 'needs' : ''}`} style={{ scrollMarginTop: '5rem' }}>
      {r.crop && (
        <div className="shot stack tight">
          <span className="small soft">{t('On your paper', 'Aap ki parchi par')}</span>
          <img src={r.crop} alt={t(`Line ${n} of the paper. Read as: ${r.raw}`, `Parchi ki line ${n}. Aisay parhi gayi: ${r.raw}`)} />
        </div>
      )}
      <div className="fields">
        <div className="row between">
          <h2 className="h3">{r.text || t(`Medicine ${n}`, `Dawai ${n}`)}</h2>
          {!typed && !r.agreed && <Status tone={SURE_TONE[sure]}>{label}</Status>}
        </div>
        {compact ? (
          <Summary row={r} />
        ) : (
          <>
            <Field
              label={t('Medicine and strength', 'Dawai aur taqat (mg)')}
              error={
                r.tried && bad.name
                  ? t('Write the name from the paper', 'Parchi se naam likhein')
                  : r.strengthClash
                    ? t(
                        `The paper seems to say ${r.strengthClash}. This medicine is listed as ${m?.strength}. Check the strength.`,
                        `Parchi par ${r.strengthClash} lag raha hai. Yeh dawai ${m?.strength} mein hai. Taqat check karein.`,
                      )
                    : null
              }
              hint={
                m
                  ? `${m.generic}. ${m.use[lang]}`
                  : r.text
                    ? t(
                        'Not in our list. It is kept as you write it, but stores cannot be compared for it.',
                        'Hamari list mein nahi. Jaise likhein waise save hogi, lekin stores compare nahi honge.',
                      )
                    : t('Start typing to search', 'Dhoondne ke liye likhein')
              }
            >
              {(f) => (
                <MedicineSearch
                  id={f.id}
                  describedBy={f['aria-describedby']}
                  invalid={f['aria-invalid']}
                  className={mark('name')}
                  value={r.text}
                  onType={(text) => change({ text, medId: null, strengthClash: null, others: [], sure: { ...r.sure, name: 'clear' } })}
                  onPick={(x) =>
                    change({
                      text: medName(x),
                      medId: x.id,
                      name: x.brand,
                      strength: x.strength,
                      strengthClash: null,
                      others: [],
                      sure: { ...r.sure, name: 'clear' },
                    })
                  }
                />
              )}
            </Field>
            {r.others.length > 0 && r.sure.name !== 'clear' && (
              <div className="row tight">
                <span className="small">{t('Or did it say:', 'Ya yeh likha tha:')}</span>
                {r.others.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="btn small"
                    onClick={() => {
                      const x = findMed(id)!;
                      change({
                        text: medName(x),
                        medId: id,
                        name: x.brand,
                        strength: x.strength,
                        strengthClash: null,
                        others: [],
                        sure: { ...r.sure, name: 'clear' },
                      });
                    }}
                  >
                    {optionLabel(id)}
                  </button>
                ))}
              </div>
            )}

            <div className="field">
              <span className="label row tight">
                {t('Tablets each time', 'Har waqt kitni')} {!r.asNeeded && <span className="num">({notation(r.dose)})</span>}
                {r.sure.dose !== 'clear' && !r.asNeeded && <Status tone="warn">{t('Check this', 'Yeh check karein')}</Status>}
              </span>
              {r.asNeeded ? (
                <p>{t('Only when needed (SOS). No reminders.', 'Sirf zaroorat par (SOS). Reminder nahi aayega.')}</p>
              ) : (
                <DoseEditor
                  dose={r.dose}
                  showEvening={r.evening}
                  onChange={(dose) => change({ dose, sure: { ...r.sure, dose: 'clear' } })}
                />
              )}
              {r.tried && bad.dose && <span className="error">{t('Set at least one time', 'Kam az kam ek waqt chunein')}</span>}
              <div className="row tight edge-row">
                {!r.asNeeded && !r.evening && !r.dose.evening && (
                  <button type="button" className="btn quiet small" onClick={() => change({ evening: true, agreed: r.agreed })}>
                    {t('Add an evening dose', 'Shaam ki dose add karein')}
                  </button>
                )}
                <button
                  type="button"
                  className="btn quiet small"
                  onClick={() => change({ asNeeded: !r.asNeeded, sure: { ...r.sure, dose: 'clear', days: 'clear' } })}
                >
                  {r.asNeeded
                    ? t('It has fixed times', 'Is ke waqt muqarrar hain')
                    : t('Only when needed (SOS)', 'Sirf zaroorat par (SOS)')}
                </button>
              </div>
            </div>

            <div className="row top" style={{ gap: '1.25rem' }}>
              {!r.asNeeded && (
                <Field
                  label={t('For how many days', 'Kitne din')}
                  error={r.tried && bad.days ? t('Write the days, or choose Ongoing', 'Din likhein, ya Jaari chunein') : null}
                >
                  {(f) => (
                    <div className="row tight">
                      <input
                        {...f}
                        className={`input num ${mark('days')}`}
                        style={{ width: '6rem' }}
                        inputMode="numeric"
                        disabled={r.ongoing}
                        value={r.ongoing ? '' : (r.days ?? '')}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, '').slice(0, 3);
                          change({ days: v ? Number(v) : null, sure: { ...r.sure, days: 'clear' } });
                        }}
                      />
                      <button
                        type="button"
                        className="btn small"
                        aria-pressed={r.ongoing}
                        onClick={() => change({ ongoing: !r.ongoing, sure: { ...r.sure, days: 'clear' } })}
                      >
                        {r.ongoing && <Check size={18} aria-hidden />} {t('Ongoing', 'Jaari')}
                      </button>
                    </div>
                  )}
                </Field>
              )}
              <div className="field">
                <span className="label">{t('With food', 'Khane ke sath')}</span>
                <Choice
                  label={t('With food', 'Khane ke sath')}
                  value={r.food}
                  onChange={(food) => change({ food })}
                  options={(['before', 'after', 'any'] as const).map((v) => ({ value: v, label: FOOD_NAME[v][lang] }))}
                />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="foot-row">
        {r.agreed ? (
          <Status tone="ok">{typed ? t('Checked', 'Check ho gayi') : t('Matches the paper', 'Parchi se milti hai')}</Status>
        ) : (
          <button
            type="button"
            className="btn main"
            onClick={() =>
              ready(r)
                ? change({ agreed: true, tried: true, sure: { name: 'clear', dose: 'clear', days: 'clear' }, strengthClash: null })
                : change({ tried: true })
            }
          >
            <Check size={20} strokeWidth={3} aria-hidden />{' '}
            {typed ? t('This is correct', 'Yeh sahi hai') : t('Matches the paper', 'Parchi se milti hai')}
          </button>
        )}
        <div className="row tight">
          {compact && (
            <button
              type="button"
              className="btn quiet"
              onClick={() => {
                setOpen(true);
                change({ agreed: false });
              }}
            >
              <PenLine size={20} aria-hidden /> {t('Change', 'Badlein')}
            </button>
          )}
          <button type="button" className="btn quiet danger" onClick={onRemove}>
            <Trash2 size={20} aria-hidden /> {t('Remove', 'Hatayein')}
          </button>
        </div>
      </div>
    </article>
  );
}

/** Everything that was read, on one line, right under the cut-out from the paper. */
function Summary({ row: r }: { row: Row }) {
  const { t, lang } = useT();
  if (r.asNeeded)
    return (
      <p>
        {t('Only when needed (SOS)', 'Sirf zaroorat par (SOS)')}
        {r.food !== 'any' && `, ${FOOD_NAME[r.food][lang].toLowerCase()}`}
      </p>
    );
  return (
    <div className="row" style={{ gap: '0.5rem 1.4rem' }}>
      <span className="shorthand">{notation(r.dose)}</span>
      {activeSlots(r.dose).map((s) => {
        const Icon = SLOT_ICON[s];
        return (
          <span className="row tight" key={s}>
            <Icon size={22} aria-hidden /> {SLOT_NAME[s][lang]} <strong className="num">{half(r.dose[s])}</strong>
          </span>
        );
      })}
      <span>{r.ongoing ? t('Ongoing', 'Jaari') : t(`${r.days} ${r.days === 1 ? 'day' : 'days'}`, `${r.days} din`)}</span>
      {r.food !== 'any' && <span>{FOOD_NAME[r.food][lang]}</span>}
    </div>
  );
}

function CountStep({
  rows,
  have,
  setHave,
  onBack,
  onSave,
}: {
  rows: Row[];
  have: Record<string, number>;
  setHave: (h: Record<string, number>) => void;
  onBack: () => void;
  onSave: () => void;
}) {
  const { t, lang } = useT();
  return (
    <>
      <div>
        <h2>{t('How many tablets you need', 'Aap ko kitni goliyan chahiyen')}</h2>
        <p className="soft">
          {t(
            'If you already have some at home, write how many. The app will tell you when they run low.',
            'Agar kuch ghar par hain to likh dein. Kam hone par app khud batayegi.',
          )}
        </p>
      </div>
      <div className="sheet flush">
        <table className="table stackable">
          <thead>
            <tr>
              <th>{t('Medicine', 'Dawai')}</th>
              <th>{t('For the full course', 'Poore course ke liye')}</th>
              <th>{t('At home now', 'Abhi ghar par')}</th>
              <th>{t('To buy', 'Khareedni hain')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const m = findMed(r.medId);
              const need = courseUnits({ dose: r.dose, days: r.ongoing ? null : r.days, asNeeded: r.asNeeded });
              const buy = Math.max(0, need - (have[r.id] ?? 0));
              return (
                <tr key={r.id}>
                  <td className="lead">
                    <strong>{r.text}</strong>
                    <br />
                    <span className="small soft num">
                      {r.asNeeded
                        ? t('Only when needed', 'Sirf zaroorat par')
                        : `${notation(r.dose)}, ${r.ongoing ? t('ongoing, counted for 30 days', 'jaari, 30 din ka hisaab') : t(`${r.days} days`, `${r.days} din`)}`}
                    </span>
                  </td>
                  <td data-label={t('For the full course', 'Poore course ke liye')} className="num">
                    {r.asNeeded ? '-' : `${need} ${formWord(m?.form, need, lang)}`}
                  </td>
                  <td data-label={t('At home now', 'Abhi ghar par')}>
                    <input
                      className="input num"
                      style={{ width: '6rem' }}
                      inputMode="numeric"
                      aria-label={t(`${r.text}, tablets at home`, `${r.text}, ghar par goliyan`)}
                      placeholder="0"
                      value={have[r.id] || ''}
                      onChange={(e) => setHave({ ...have, [r.id]: Number(e.target.value.replace(/\D/g, '').slice(0, 3)) })}
                    />
                  </td>
                  <td data-label={t('To buy', 'Khareedni hain')} className="strong num">
                    {r.asNeeded
                      ? '-'
                      : buy === 0
                        ? t('Nothing', 'Kuch nahi')
                        : m
                          ? inStrips(buyable(m.id, buy), m, lang)
                          : `${buy} ${formWord(undefined, buy, lang)}`}
                    {m && !m.loose && buy > 0 && (
                      <span className="small soft" style={{ fontWeight: 400 }}>
                        {' '}
                        ({t('full strips only', 'sirf poora patta')})
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Note>
        <span>
          {t(
            'Reading by a machine only helps. Before the first dose, show this list to your pharmacist or doctor.',
            'Machine ka parhna sirf madad hai. Pehli dose se pehle yeh list pharmacist ya doctor ko dikhayein.',
          )}
        </span>
      </Note>
      <div className="row between">
        <button type="button" className="btn quiet" onClick={onBack}>
          {t('Go back and correct', 'Wapas ja kar theek karein')}
        </button>
        <button type="button" className="btn main big" onClick={onSave}>
          <Check size={22} strokeWidth={3} aria-hidden /> {t('Save and start', 'Save karein aur shuru karein')}
        </button>
      </div>
    </>
  );
}

function Saved({ meds, onAgain }: { meds: MedEntry[]; onAgain: () => void }) {
  const { t, lang } = useT();
  const { slotTimes } = useSlice('settings');
  const timed = meds.filter((m) => !m.asNeeded);
  return (
    <>
      <Note tone="ok" role="status">
        <strong>{t('Your dose times are ready', 'Aap ke dose ke waqt tayyar hain')}</strong>
        {timed.length > 0 && (
          <ul>
            {timed.map((m) => (
              <li key={m.id}>
                {m.name}: {t('first dose', 'pehli dose')} {SLOT_NAME[m.startSlot][lang].toLowerCase()} {clock(slotTimes[m.startSlot])},{' '}
                {half(m.dose[m.startSlot])} {formWord(findMed(m.medId)?.form, m.dose[m.startSlot], lang)}
              </li>
            ))}
          </ul>
        )}
      </Note>
      <div className="doors">
        <Link to="/patient/find" className="door">
          <MapPin size={26} aria-hidden />
          <h3>{t('Find these medicines', 'Yeh dawaiyan dhoondein')}</h3>
          <p className="soft">
            {t('See which store has all of them, and the total price', 'Dekhein kis store par sab milengi aur kul qeemat')}
          </p>
        </Link>
        <Link to="/patient/reminders" className="door">
          <Bell size={26} aria-hidden />
          <h3>{t('Turn on reminders', 'Reminders on karein')}</h3>
          <p className="soft">{t('Set your times and add alarms to your phone', 'Apne waqt set karein aur phone mein alarm lagayein')}</p>
        </Link>
      </div>
      <div className="row">
        <Link to="/patient" className="btn main">
          {t("See today's doses", 'Aaj ki dose dekhein')}
        </Link>
        <button type="button" className="btn" onClick={onAgain}>
          <Plus size={20} aria-hidden /> {t('Add another prescription', 'Ek aur parchi add karein')}
        </button>
      </div>
    </>
  );
}
