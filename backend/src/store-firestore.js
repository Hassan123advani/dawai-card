import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  collection, deleteDoc, doc, getDoc, getDocs, getFirestore, limit as max, orderBy, query, runTransaction, setDoc, where,
} from 'firebase/firestore/lite';

const CHUNK = 900_000; // Firestore ka ek document 1 MB se bara nahi ho sakta

export async function firestoreStore(env) {
  const app = initializeApp({ apiKey: env.FIREBASE_API_KEY, projectId: env.FIREBASE_PROJECT_ID, authDomain: `${env.FIREBASE_PROJECT_ID}.firebaseapp.com` });
  await signInWithEmailAndPassword(getAuth(app), env.FIREBASE_USER, env.FIREBASE_PASSWORD);
  const db = getFirestore(app);
  const device = (id) => doc(db, 'devices', id);
  const part = (id, version, n) => doc(db, 'backups', id, 'parts', `${version}-${n}`);

  async function dropParts(id, meta) {
    if (!meta?.version) return;
    await Promise.all(Array.from({ length: meta.parts }, (_, n) => deleteDoc(part(id, meta.version, n))));
  }

  return {
    async createDevice(id, data) { await setDoc(device(id), data); },
    async getDevice(id) { const s = await getDoc(device(id)); return s.exists() ? s.data() : null; },
    updateDevice(id, fn) {
      return runTransaction(db, async (tx) => {
        const s = await tx.get(device(id));
        if (!s.exists()) return null;
        const next = fn(s.data());
        if (next) tx.set(device(id), next);
        return next ?? s.data();
      });
    },
    async deleteDevice(id) { await deleteDoc(device(id)); },
    async dueDevices(now, n) {
      const s = await getDocs(query(collection(db, 'devices'), where('nextAt', '<=', now), orderBy('nextAt'), max(n)));
      return s.docs.map((d) => d.id);
    },
    async earliest() {
      const s = await getDocs(query(collection(db, 'devices'), where('nextAt', '>', 0), orderBy('nextAt'), max(1)));
      return s.empty ? null : s.docs[0].data().nextAt;
    },
    async setWake(at) { await setDoc(doc(db, 'public', 'jagao'), { at: at ?? 0 }); },
    putInvite(code, data) {
      const ref = doc(db, 'invites', code);
      return runTransaction(db, async (tx) => {
        const s = await tx.get(ref);
        if (s.exists() && s.data().exp > Date.now()) return false;
        tx.set(ref, data);
        return true;
      });
    },
    takeInvite(code) {
      const ref = doc(db, 'invites', code);
      return runTransaction(db, async (tx) => {
        const s = await tx.get(ref);
        if (!s.exists()) return null;
        tx.delete(ref);
        return s.data();
      });
    },
    async getAccount(id) { const s = await getDoc(doc(db, 'accounts', id)); return s.exists() ? s.data() : null; },
    upsertAccount(id, fn) {
      const ref = doc(db, 'accounts', id);
      return runTransaction(db, async (tx) => {
        const s = await tx.get(ref); const old = s.exists() ? s.data() : null;
        const next = fn(old ? structuredClone(old) : null);
        if (next) tx.set(ref, next);
        return next ?? old;
      });
    },
    async deleteAccount(id) { await deleteDoc(doc(db, 'accounts', id)); },
    async getBackupMeta(id) { const s = await getDoc(doc(db, 'backups', id)); return s.exists() ? s.data() : null; },
    async putBackup(id, meta, data) {
      // Pehle naye tukre, phir meta: beech mein net kat jaye to purana backup salamat rehta hai.
      const old = await this.getBackupMeta(id);
      const version = `v${Date.now()}`;
      const parts = Math.ceil(data.length / CHUNK);
      for (let n = 0; n < parts; n++) await setDoc(part(id, version, n), { d: data.slice(n * CHUNK, (n + 1) * CHUNK) });
      await setDoc(doc(db, 'backups', id), { ...meta, version, parts });
      await dropParts(id, old);
    },
    async getBackup(id) {
      const meta = await this.getBackupMeta(id);
      if (!meta) return null;
      const parts = await Promise.all(Array.from({ length: meta.parts }, (_, n) => getDoc(part(id, meta.version, n))));
      if (parts.some((p) => !p.exists())) return null;
      return { ...meta, data: parts.map((p) => p.data().d).join('') };
    },
    async deleteBackup(id) {
      const meta = await this.getBackupMeta(id);
      await deleteDoc(doc(db, 'backups', id));
      await dropParts(id, meta);
    },
  };
}
