import { CLASH_RULES, SAME_SALT_SOURCES, type ClashRule } from '../data/clashRules';
import { findMed } from '../data/medicines';
import { minutesOf } from './dates';
import { activeSlots } from './schedule';
import type { DoseMap, Settings, Slot } from './types';
import { SLOTS } from './types';

export interface ClashInput {
  id: string;
  medId: string | null;
  name: string;
  dose: DoseMap;
  asNeeded: boolean;
}

export interface Clash {
  key: string;
  a: ClashInput;
  b: ClashInput;
  kind: 'same-salt' | 'ask' | 'gap';
  say: { en: string; ru: string };
  source?: { name: string; url: string };
  /** A better time for a once-a-day supplement, when one exists. */
  move?: { id: string; name: string; from: Slot; to: Slot };
}

/** Is any dose of A too close to a dose of B? */
function tooClose(a: DoseMap, b: DoseMap, rule: ClashRule, times: Settings['slotTimes']) {
  const before = (rule.beforeB ?? 0) * 60;
  const after = (rule.afterB ?? 0) * 60;
  return activeSlots(a).some((sa) =>
    activeSlots(b).some((sb) => {
      const gap = minutesOf(times[sb]) - minutesOf(times[sa]);
      return gap >= 0 ? gap < before : -gap < after;
    }),
  );
}

export function findClashes(meds: ClashInput[], times: Settings['slotTimes']): Clash[] {
  const out: Clash[] = [];
  for (let i = 0; i < meds.length; i++) {
    for (let j = i + 1; j < meds.length; j++) {
      const x = meds[i];
      const y = meds[j];
      const mx = findMed(x.medId);
      const my = findMed(y.medId);
      if (!mx || !my) continue;

      const salts = (g: string) => g.toLowerCase().split(/\s*\+\s*/);
      const shared = salts(mx.generic).find((s) => salts(my.generic).includes(s));
      if (shared && !/vitamin/.test(shared)) {
        const salt = shared[0].toUpperCase() + shared.slice(1);
        out.push({
          key: `same|${x.id}|${y.id}`,
          a: x,
          b: y,
          kind: 'same-salt',
          say: {
            en: `Both contain ${salt}. Taking both means a double dose. Ask before you take them together.`,
            ru: `Dono mein ${salt} hai. Dono lene ka matlab double dose. Saath lene se pehle poochein.`,
          },
          source: SAME_SALT_SOURCES.find((x) => x.salt.test(shared)),
        });
        continue;
      }

      for (const rule of CLASH_RULES) {
        const straight = rule.a.test(mx.generic) && rule.b.test(my.generic);
        const flipped = !straight && rule.a.test(my.generic) && rule.b.test(mx.generic);
        if (!straight && !flipped) continue;
        const [a, b] = straight ? [x, y] : [y, x];

        if (rule.kind === 'ask') {
          out.push({ key: `${rule.id}|${a.id}|${b.id}`, a, b, kind: 'ask', say: rule.say, source: rule.source });
          break;
        }
        if (a.asNeeded || b.asNeeded || !tooClose(a.dose, b.dose, rule, times)) continue;
        out.push({
          key: `${rule.id}|${a.id}|${b.id}`,
          a,
          b,
          kind: 'gap',
          say: rule.say,
          source: rule.source,
          move: betterTime(a, b, rule, meds, times),
        });
        break;
      }
    }
  }
  return out;
}

/**
 * Only a once-a-day supplement (calcium, zinc) may be moved. Prescribed medicines keep the doctor's time.
 * The new time is offered only if it creates no other timing clash.
 */
function betterTime(a: ClashInput, b: ClashInput, rule: ClashRule, all: ClashInput[], times: Settings['slotTimes']): Clash['move'] {
  const supplement = findMed(b.medId);
  const slots = activeSlots(b.dose);
  if (!supplement || supplement.rx || slots.length !== 1) return undefined;
  const from = slots[0];
  for (const to of SLOTS.filter((s) => s !== from && s !== 'evening')) {
    const dose: DoseMap = { ...b.dose, [from]: 0, [to]: b.dose[from] };
    if (tooClose(a.dose, dose, rule, times)) continue;
    const others = all.filter((m) => m.id !== b.id && m.id !== a.id);
    const clean = others.every((o) => {
      const g = findMed(o.medId)?.generic ?? '';
      return CLASH_RULES.every(
        (r) => r.kind !== 'gap' || !r.a.test(g) || !r.b.test(supplement.generic) || !tooClose(o.dose, dose, r, times),
      );
    });
    if (clean) return { id: b.id, name: b.name, from, to };
  }
  return undefined;
}
