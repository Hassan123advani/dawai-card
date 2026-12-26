import { pick, type T } from '../data/words';
import { useSlice } from './state';
import type { Lang } from './types';

export function useT(): { t: T; lang: Lang } {
  const lang = useSlice('settings').lang;
  return { t: pick(lang), lang };
}
