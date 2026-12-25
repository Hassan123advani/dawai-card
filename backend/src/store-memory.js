// Tests ke liye: Firestore wale store jaisa hi interface, sirf memory mein.
const copy = (v) => (v === undefined ? undefined : structuredClone(v));

export function memoryStore() {
  const devices = new Map(); const invites = new Map(); const backups = new Map(); const accounts = new Map();
  let wake;
  return {
    async createDevice(id, doc) { devices.set(id, copy(doc)); },
    async getDevice(id) { return copy(devices.get(id)) ?? null; },
    async updateDevice(id, fn) {
      const cur = devices.get(id);
      if (!cur) return null;
      const next = fn(copy(cur));
      if (next) devices.set(id, copy(next));
      return copy(next ?? cur);
    },
    async deleteDevice(id) { devices.delete(id); },
    async dueDevices(now, limit) { return [...devices].filter(([, d]) => d.nextAt !== null && d.nextAt <= now).slice(0, limit).map(([id]) => id); },
    async earliest() { const a = [...devices.values()].map((d) => d.nextAt).filter((x) => x !== null); return a.length ? Math.min(...a) : null; },
    async setWake(at) { wake = at; },
    getWake: () => wake,
    async putInvite(code, doc) { if (invites.has(code) && invites.get(code).exp > Date.now()) return false; invites.set(code, copy(doc)); return true; },
    async takeInvite(code) { const d = invites.get(code); invites.delete(code); return copy(d) ?? null; },
    async getAccount(id) { return copy(accounts.get(id)) ?? null; },
    async upsertAccount(id, fn) { const next = fn(copy(accounts.get(id)) ?? null); if (next) accounts.set(id, copy(next)); return copy(accounts.get(id)); },
    async deleteAccount(id) { accounts.delete(id); },
    async getBackupMeta(id) { const b = backups.get(id); return b ? { writeHash: b.writeHash, updatedAt: b.updatedAt, stamp: b.stamp } : null; },
    async putBackup(id, meta, data) { backups.set(id, { ...meta, data }); },
    async getBackup(id) { return copy(backups.get(id)) ?? null; },
    async deleteBackup(id) { backups.delete(id); },
  };
}
