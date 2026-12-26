import type { Food, Lang, Slot } from '../lib/types';

/** t('English', 'Roman Urdu'). Both languages sit side by side at the place they are used. */
export type T = (en: string, ru: string) => string;

export const pick =
  (lang: Lang): T =>
  (en, ru) =>
    lang === 'ru' ? ru : en;

/** The dose itself is always shown in Urdu script too, next to an icon. */
export const SLOT_NAME: Record<Slot, { en: string; ru: string; ur: string }> = {
  morning: { en: 'Morning', ru: 'Subah', ur: 'صبح' },
  noon: { en: 'Noon', ru: 'Dopahar', ur: 'دوپہر' },
  evening: { en: 'Evening', ru: 'Shaam', ur: 'شام' },
  night: { en: 'Night', ru: 'Raat', ur: 'رات' },
};

export const FOOD_NAME: Record<Food, { en: string; ru: string; ur: string }> = {
  before: { en: 'Before food', ru: 'Khane se pehle', ur: 'کھانے سے پہلے' },
  after: { en: 'After food', ru: 'Khane ke baad', ur: 'کھانے کے بعد' },
  any: { en: 'Any time', ru: 'Kabhi bhi', ur: '' },
};
