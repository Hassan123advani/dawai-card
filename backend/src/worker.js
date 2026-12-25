import { medDay, plan, prune } from './time.js';

const LEASE = 60_000;

/** Waqt par yaad dehani bhejta hai. Do dafa chale to bhi ek hi notification rehti hai (tag aur sent ki wajah se). */
export function createWorker({ store, push, log, clock = Date.now }) {
  // Jo kaam abhi baqi hai wo pehle, warna plan badalte hi us waqt ki yaad dehani gum ho jati.
  const refresh = (d, now) => { const p = plan(d, now); d.nextAt = p.due.length ? now : p.nextAt; return d; };

  async function deliver(device, id, job) {
    const targets = job.kind === 'ghar' ? device.watchers : [id];
    let delivered = 0;
    for (const target of targets) {
      const t = target === id ? device : await store.getDevice(target);
      if (!t) { await store.updateDevice(id, (d) => ({ ...d, watchers: d.watchers.filter((w) => w !== target) })); continue; }
      const result = await push(t.sub, { kind: job.kind, slot: job.slot, day: job.day, from: job.kind === 'ghar' ? id : undefined });
      if (result === 'sent') delivered++;
      if (result === 'gone') await store.deleteDevice(target);
    }
    return delivered;
  }

  async function runOne(id) {
    const now = clock();
    let jobs = [];
    // Pehle kaam apne naam karo (lease), phir bhejo, phir "bhej diya" likho.
    const device = await store.updateDevice(id, (d) => {
      jobs = [];
      if (d.nextAt === null || d.nextAt > now) return null;
      const p = plan(d, now);
      jobs = p.due;
      for (const s of p.skip) d.sent[s.key] = now;
      d.nextAt = jobs.length ? now + LEASE : p.nextAt;
      return d;
    });
    if (!device || !jobs.length) return 0;
    let count = 0;
    for (const job of jobs) count += await deliver(device, id, job);
    await store.updateDevice(id, (d) => {
      for (const job of jobs) d.sent[job.key] = now;
      const day = medDay(now, d.tz);
      d.sent = prune(d.sent, day);
      d.done = prune(d.done, day);
      return refresh(d, now);
    });
    return count;
  }

  let running = false;
  async function tick() {
    if (running) return 0;
    running = true;
    try {
      const ids = await store.dueDevices(clock(), 200);
      let count = 0;
      for (const id of ids) {
        try { count += await runOne(id); } catch (e) { log('reminder_failed', { error: e.message }); }
      }
      if (ids.length) { await syncWake(); log('tick', { devices: ids.length, sent: count }); }
      return count;
    } finally { running = false; }
  }

  let lastWake;
  async function syncWake() {
    const at = await store.earliest();
    if (at !== lastWake) { await store.setWake(at); lastWake = at; }
    return at;
  }

  return { tick, syncWake, refresh, nextWake: () => lastWake ?? null };
}
