import { CircleCheck, Info, Minus, Plus, ShieldAlert, TriangleAlert, X } from 'lucide-react';
import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { useT } from '../lib/i18n';

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'plain';

const TONE_ICON = { ok: CircleCheck, warn: TriangleAlert, bad: ShieldAlert, info: Info, plain: null };

/** Status always carries an icon and words. Colour only repeats the message. */
export function Status({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) {
  const Icon = TONE_ICON[tone];
  return (
    <span className={`status ${tone}`}>
      {Icon && <Icon size={16} aria-hidden />}
      {children}
    </span>
  );
}

export function Note({ tone = 'plain', children, role }: { tone?: Tone; children: ReactNode; role?: 'alert' | 'status' }) {
  const Icon = TONE_ICON[tone] ?? Info;
  return (
    <div className={`note ${tone}`} role={role}>
      <Icon size={22} aria-hidden />
      <div className="grow stack tight">{children}</div>
    </div>
  );
}

export function Switch({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => onChange(!on)}>
      <span className="track" aria-hidden />
      <span>{children}</span>
    </button>
  );
}

export function Choice<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: { value: V; label: ReactNode }[];
  onChange: (v: V) => void;
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

interface StepperProps {
  label: string;
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
  show?: (n: number) => string;
  /** Allows a half, but only on the way down: 0 goes up to 1, and 1 goes down to a half. */
  halves?: boolean;
}

export function Stepper({ label, value, onChange, step = 1, min = 0, max = 999, show, halves }: StepperProps) {
  const { t } = useT();
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  const down = halves && value === 1 ? 0.5 : halves && value === 0.5 ? 0 : value - step;
  const up = halves && value === 0.5 ? 1 : value + step;
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => set(down)} disabled={value <= min} aria-label={t(`Less, ${label}`, `Kam karein, ${label}`)}>
        <Minus size={20} aria-hidden />
      </button>
      <output aria-live="polite">{show ? show(value) : value}</output>
      <button type="button" onClick={() => set(up)} disabled={value >= max} aria-label={t(`More, ${label}`, `Zyada karein, ${label}`)}>
        <Plus size={20} aria-hidden />
      </button>
    </div>
  );
}

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: (props: { id: string; 'aria-describedby': string | undefined; 'aria-invalid': boolean | undefined }) => ReactNode;
}

export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': error || hint ? `${id}-d` : undefined, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <span className="error" id={`${id}-d`}>
          <TriangleAlert size={16} aria-hidden /> {error}
        </span>
      ) : (
        hint && (
          <span className="hint" id={`${id}-d`}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

/* ---------- Dialogs ---------- */

/** Open dialogs, newest last. Messages and the inspector draw inside the top one, or they would sit behind it. */
let layers: HTMLElement[] = [];
const layerListeners = new Set<() => void>();
const setLayers = (next: HTMLElement[]) => {
  layers = next;
  layerListeners.forEach((l) => l());
};
export const useTopLayer = () =>
  useSyncExternalStore(
    (l) => {
      layerListeners.add(l);
      return () => {
        layerListeners.delete(l);
      };
    },
    () => layers[layers.length - 1] ?? document.body,
  );

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { t } = useT();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    setLayers([...layers, el]);
    return () => {
      setLayers(layers.filter((l) => l !== el));
      el.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? 'modal wide' : 'modal'}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        // A press on the dark area around the dialog, not a drag that started inside a field.
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-head">
        <h2 id={id}>{title}</h2>
        <button type="button" className="btn quiet icon" onClick={onClose} aria-label={t('Close', 'Band karein')}>
          <X size={24} aria-hidden />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
