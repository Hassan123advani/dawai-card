import { useRef, useState } from 'react';
import { useT } from '../lib/i18n';
import { StockError } from '../lib/inventory';
import { toast } from './toast';

/** For buttons that change a store. Ignores a second press while the first is on its way, and says why something was refused. */
export function useAct() {
  const { t, lang } = useT();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const run = async (work: () => Promise<void>, onRefused: (reason: string) => void = (reason) => toast(reason, { tone: 'bad' })) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await work();
    } catch (e) {
      onRefused(e instanceof StockError ? e.say(lang) : t('Not saved. Try again', 'Save nahi hua. Dobara try karein'));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return { busy, run };
}
