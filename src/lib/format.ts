import type { Form, Lang, Medicine } from './types';

export const uid = (prefix = '') => prefix + (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).slice(0, 13);

export const rupees = (n: number) => `Rs ${Math.round(n).toLocaleString('en-PK')}`;

/** Price of one tablet, where paisas matter. */
export const rupeesEach = (n: number) => `Rs ${n.toFixed(n % 1 ? 2 : 0)}`;

export const half = (n: number) => {
  const whole = Math.floor(n);
  return n % 1 === 0.5 ? `${whole || ''}½` : String(n);
};

export const formWord = (form: Form | undefined, n: number, lang: Lang) => {
  if (lang === 'ru') return form === 'capsule' ? 'capsule' : n === 1 || n === 0.5 ? 'goli' : 'goliyan';
  const w = form === 'capsule' ? 'capsule' : 'tablet';
  return n > 1 ? `${w}s` : w;
};

/** "2 strips and 4 tablets", the way both patients and shop staff count. */
export const inStrips = (units: number, m: Pick<Medicine, 'strip' | 'form'>, lang: Lang) => {
  const s = Math.floor(units / m.strip);
  const single = units % m.strip;
  const parts: string[] = [];
  if (s) parts.push(lang === 'ru' ? `${s} ${s === 1 ? 'patta' : 'pattay'}` : `${s} ${s === 1 ? 'strip' : 'strips'}`);
  if (single || !s) parts.push(`${single} ${formWord(m.form, single || 2, lang)}`);
  return parts.join(lang === 'ru' ? ' aur ' : ' and ');
};

export const cleanPhone = (raw: string) => {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('0092')) d = d.slice(4);
  else if (d.startsWith('92') && d.length === 12) d = d.slice(2);
  if (d.length === 10 && d.startsWith('3')) d = `0${d}`;
  return d;
};

export const validPhone = (raw: string) => /^03\d{9}$/.test(cleanPhone(raw));

export const prettyPhone = (p: string) => (p.length === 11 ? `${p.slice(0, 4)} ${p.slice(4)}` : p);

/** Shown on shared screens and paper, so a customer's full number is not on display. */
export const maskPhone = (p: string) => (p.length === 11 ? `${p.slice(0, 4)} ****${p.slice(8)}` : p);

export const ago = (t: number, now: number, lang: Lang) => {
  const min = Math.max(0, Math.round((now - t) / 60_000));
  const say = (n: number, en: string, ru: string) => (lang === 'ru' ? `${n} ${ru} pehle` : `${n} ${en}${n === 1 ? '' : 's'} ago`);
  if (min < 1) return lang === 'ru' ? 'abhi' : 'just now';
  if (min < 60) return say(min, 'minute', 'minute');
  const h = Math.round(min / 60);
  if (h < 36) return say(h, 'hour', 'ghante');
  return say(Math.round(h / 24), 'day', 'din');
};

export const until = (t: number, now: number, lang: Lang) => {
  const min = Math.max(0, Math.round((t - now) / 60_000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (lang === 'ru') return h ? `${h} ghante${m ? ` ${m} minute` : ''} mein` : `${m} minute mein`;
  return h ? `in ${h} h${m ? ` ${m} min` : ''}` : `in ${m} min`;
};
