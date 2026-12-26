import { CircleCheck, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { dp } from '../data/principles';
import { useT } from '../lib/i18n';
import { StockError } from '../lib/inventory';
import { onStorageFull } from '../lib/state';
import { useTopLayer } from './ui';

interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'bad';
  /** May take a moment. Returns false, or fails, when it is too late to undo. */
  undo?: () => unknown;
}

let push: (t: Omit<Toast, 'id'>) => void = () => {};
let last = 0;

/** Tells the person what just happened. With `undo`, it stays longer and can be reversed. */
export const toast = (text: string, opts: { tone?: 'ok' | 'bad'; undo?: () => unknown } = {}) =>
  push({ text, tone: opts.tone ?? 'ok', undo: opts.undo });

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  const layer = useTopLayer();
  const { t, lang } = useT();

  useEffect(() => {
    push = (item) => {
      const id = ++last;
      setItems((list) => [...list.slice(-2), { ...item, id }]);
      window.setTimeout(() => setItems((list) => list.filter((x) => x.id !== id)), item.undo ? 9000 : 5000);
    };
    return onStorageFull(() =>
      toast('This phone has no space left for saving. Delete an old prescription picture and try again.', { tone: 'bad' }),
    );
  }, []);

  return createPortal(
    <div className="toasts" role="status" aria-live="polite">
      {items.map((x) => (
        <div
          key={x.id}
          className={`toast ${x.tone}`}
          {...(x.tone === 'ok'
            ? dp('feedback', 'A message says what just happened. Where it can be reversed, it offers Undo.')
            : dp('error', 'An action that cannot work is stopped, and the message says why.'))}
        >
          {x.tone === 'ok' ? <CircleCheck size={22} aria-hidden /> : <TriangleAlert size={22} aria-hidden />}
          <span className="grow">{x.text}</span>
          {x.undo && (
            <button
              type="button"
              onClick={() => {
                setItems((list) => list.filter((y) => y.id !== x.id));
                Promise.resolve()
                  .then(x.undo)
                  .then((worked) => {
                    if (worked === false)
                      throw new StockError(
                        'Something else changed since then, so this cannot be taken back',
                        'Is ke baad kuch aur badal chuka hai, is liye yeh wapas nahi ho sakta',
                      );
                  })
                  .catch((e) =>
                    toast(e instanceof StockError ? e.say(lang) : t('This could not be taken back', 'Yeh wapas nahi ho saka'), {
                      tone: 'bad',
                    }),
                  );
              }}
            >
              {t('Undo', 'Wapas karein')}
            </button>
          )}
        </div>
      ))}
    </div>,
    layer,
  );
}
