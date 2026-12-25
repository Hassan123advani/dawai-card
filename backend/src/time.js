// Yaad dehani ka hisaab. Sab functions pure hain taake test ho sakein.
const MIN = 60_000;
export const AGAIN_AFTER = 15 * MIN;
export const LATE_LIMIT = 45 * MIN; // is se purani yaad dehani bhejna faida nahi, uljhan hai
export const FAMILY_LATE_LIMIT = 180 * MIN;
const NIGHT_ENDS = '03:00'; // raat 12 ke baad li gayi dawai pichle din ki ginti mein aati hai

const formatters = new Map();
function formatter(tz) {
  if (!formatters.has(tz)) {
    formatters.set(tz, new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }));
  }
  return formatters.get(tz);
}

export function localParts(ms, tz) {
  const p = Object.fromEntries(formatter(tz).formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, second: Number(p.second) };
}

export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function toUtc(date, time, tz) {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, h, min);
  const offsetAt = (ms) => {
    const l = localParts(ms, tz);
    const [ly, lm, ld] = l.date.split('-').map(Number);
    const [lh, lmin] = l.time.split(':').map(Number);
    return Date.UTC(ly, lm - 1, ld, lh, lmin, l.second) - Math.floor(ms / 1000) * 1000;
  };
  const first = wall - offsetAt(wall);
  return wall - offsetAt(first);
}

export function medDay(ms, tz) {
  const l = localParts(ms, tz);
  return l.time < NIGHT_ENDS ? addDays(l.date, -1) : l.date;
}

const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

function runsOn(r, day) {
  return r.days.includes(weekday(day)) && (!r.from || day >= r.from) && (!r.until || day <= r.until);
}

/** Device ke abhi ke kaam aur agla waqt jab phir dekhna hai. */
export function plan(device, now) {
  const today = medDay(now, device.tz);
  const due = [];
  let nextAt = null;
  const consider = (at, limit, job) => {
    if (device.sent?.[job.key]) return;
    if (at > now) { if (nextAt === null || at < nextAt) nextAt = at; return; }
    if (now - at <= limit) due.push(job);
  };
  for (let n = -1; n <= 8; n++) {
    const day = addDays(today, n);
    for (const r of device.reminders ?? []) {
      if (!runsOn(r, day)) continue;
      const at = toUtc(r.t < NIGHT_ENDS ? addDays(day, 1) : day, r.t, device.tz);
      const id = `${day}|${r.slot}`;
      if (device.done?.[id]) continue;
      consider(at, LATE_LIMIT, { key: `${id}|waqt`, kind: 'waqt', day, slot: r.slot });
      consider(at + AGAIN_AFTER, LATE_LIMIT, { key: `${id}|dobara`, kind: 'dobara', day, slot: r.slot });
      if (device.watchers?.length) {
        consider(at + device.grace * MIN, FAMILY_LATE_LIMIT, { key: `${id}|ghar`, kind: 'ghar', day, slot: r.slot });
      }
    }
  }
  // Agar backend so raha tha aur dono waqt guzar gaye, to ek hi yaad dehani kaafi hai.
  const again = new Set(due.filter((j) => j.kind === 'dobara').map((j) => `${j.day}|${j.slot}`));
  const skip = due.filter((j) => j.kind === 'waqt' && again.has(`${j.day}|${j.slot}`));
  return { due: due.filter((j) => !skip.includes(j)), skip, nextAt };
}

export function prune(map, today) {
  const oldest = addDays(today, -3);
  return Object.fromEntries(Object.entries(map ?? {}).filter(([k]) => k.slice(0, 10) >= oldest));
}

export function todayStatus(device, now) {
  const day = medDay(now, device.tz);
  return (device.reminders ?? []).filter((r) => runsOn(r, day))
    .sort((a, b) => (a.t < NIGHT_ENDS ? '9' : '') + a.t > (b.t < NIGHT_ENDS ? '9' : '') + b.t ? 1 : -1)
    .map((r) => ({ slot: r.slot, t: r.t, doneAt: device.done?.[`${day}|${r.slot}`] ?? null }));
}
