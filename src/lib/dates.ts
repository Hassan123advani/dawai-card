const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD. */
export const dateKey = (t: number | Date = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (key: string, n: number) => {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};

/** Whole days from a to b. Uses noon-free UTC arithmetic so clock changes cannot shift it. */
export const daysBetween = (a: string, b: string) => {
  const utc = (k: string) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(b) - utc(a)) / 86_400_000);
};

export const atTime = (key: string, hhmm: string) => {
  const d = fromKey(key);
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};

export const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const clock = (t: number | string) => {
  const d = typeof t === 'number' ? new Date(t) : fromHHMM(t);
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
};

const fromHHMM = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const longDate = (t: number | string) => {
  const d = typeof t === 'string' ? fromKey(t) : new Date(t);
  return `${DAY[d.getDay()]}, ${d.getDate()} ${MONTH[d.getMonth()]}`;
};

export const shortDate = (t: number | string) => {
  const d = typeof t === 'string' ? fromKey(t) : new Date(t);
  return `${d.getDate()} ${MONTH[d.getMonth()].slice(0, 3)}`;
};

export const fullDate = (t: number | string) => {
  const d = typeof t === 'string' ? fromKey(t) : new Date(t);
  return `${d.getDate()} ${MONTH[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
};

export const weekdayLetter = (key: string) => DAY[fromKey(key).getDay()].slice(0, 3);

export const monthKey = (t: number | Date = Date.now()) => dateKey(t).slice(0, 7);

export const addMonths = (key: string, n: number) => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

export const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH[m - 1].slice(0, 3)} ${y}`;
};

const PAKISTAN = 5 * 3_600_000;

/**
 * Calendar date in Pakistan. Stock rules use this instead of the device's own clock zone,
 * so every phone and the server agree on whether a batch has expired.
 */
export const storeDate = (t: number) => new Date(t + PAKISTAN).toISOString().slice(0, 10);

/** Midnight in Pakistan at the start of that date. */
export const storeMidnight = (date: string) => Date.parse(`${date}T00:00:00Z`) - PAKISTAN;

/** Days until the end of an expiry month. Negative once it has passed. */
export const daysToExpiry = (expiry: string, now = Date.now()) => {
  const [y, m] = expiry.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return daysBetween(storeDate(now), lastDay);
};
