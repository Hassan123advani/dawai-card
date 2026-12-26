import { FOOD_NAME, SLOT_NAME } from '../data/words';
import { activeSlots } from './schedule';
import type { DoseMap, Food, Form } from './types';

const COUNT: Record<string, string> = { '0.5': 'آدھی', '1': 'ایک', '1.5': 'ڈیڑھ', '2': 'دو', '2.5': 'ڈھائی', '3': 'تین' };

const unit = (form: Form | undefined, n: number) => (form === 'capsule' ? 'کیپسول' : n > 1 ? 'گولیاں' : 'گولی');

const count = (form: Form | undefined, n: number) => {
  const w = COUNT[String(n)] ?? String(n);
  return form === 'capsule' && n === 0.5 ? 'آدھا' : w;
};

/** One dose in Urdu: "صبح ایک گولی، رات ایک گولی، کھانے کے بعد" */
export function doseInUrdu(dose: DoseMap, food: Food, form: Form | undefined, asNeeded = false) {
  if (asNeeded) return ['صرف ضرورت پڑنے پر', FOOD_NAME[food].ur].filter(Boolean).join('، ');
  const parts = activeSlots(dose).map((s) => `${SLOT_NAME[s].ur} ${count(form, dose[s])} ${unit(form, dose[s])}`);
  return [...parts, FOOD_NAME[food].ur].filter(Boolean).join('، ');
}
