// Google login. Code ka tabadla Firebase karta hai (Google ka raaz usi ke paas hai).
// Hum sirf Google ID ka hash, session ke hash, aur band backup ka code (chaabi laga kar) rakhte hain. Naam aur email nahi.
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { ApiError } from './errors.js';

const sha = (v) => createHash('sha256').update(v).digest('hex');
const SESSION = 180 * 86_400_000;
const MAX_SESSIONS = 6;
export const CODE = /^[2-9A-HJ-NP-Z]{4}(-[2-9A-HJ-NP-Z]{4}){4}$/;

export function googleClient(apiKey, log, fetcher = fetch) {
  const post = async (method, body) => {
    let r;
    try {
      r = await fetcher(`https://identitytoolkit.googleapis.com/v1/accounts:${method}`, { method: 'POST', signal: AbortSignal.timeout(15_000), headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey }, body: JSON.stringify(body) });
    } catch { throw new ApiError(502, 'GOOGLE_UNAVAILABLE', 'google did not answer'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { log('google_refused', { method, reason: String(j.error?.message ?? r.status).split(' ')[0] }); throw new ApiError(r.status >= 500 ? 502 : 401, 'LOGIN_FAILED', 'google login did not work'); }
    return j;
  };
  return {
    async start(returnTo) {
      const j = await post('createAuthUri', { providerId: 'google.com', continueUri: returnTo, authFlowType: 'CODE_FLOW', oauthScope: JSON.stringify({ 'google.com': 'openid email profile' }) });
      const url = new URL(j.authUri); url.searchParams.set('prompt', 'select_account');
      return { url: url.href, sessionId: j.sessionId };
    },
    async finish(callback, sessionId) {
      const j = await post('signInWithIdp', { requestUri: callback, sessionId, returnSecureToken: true });
      const googleId = j.providerId === 'google.com' && String(j.federatedId ?? '').split('/').pop();
      if (!googleId || !j.idToken) throw new ApiError(401, 'LOGIN_FAILED', 'google login did not work');
      // Firebase apni taraf naam aur email ka record banata hai. Hamein nahi chahiye, foran mita do.
      await post('delete', { idToken: j.idToken }).catch(() => log('google_record_not_deleted'));
      return { googleId, name: String(j.displayName ?? '').slice(0, 80), email: String(j.email ?? '').slice(0, 200) };
    },
  };
}

export function createAccounts({ store, key, clock = Date.now }) {
  const secretKey = Buffer.from(key, 'hex');
  if (secretKey.length !== 32) throw new Error('ACCOUNT_KEY must be 64 hex characters');
  const wrap = (id, text) => { const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', secretKey, iv).setAAD(Buffer.from(id)); const b = Buffer.concat([c.update(text, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); };
  const unwrap = (id, v) => { const b = Buffer.from(v, 'base64'); const d = createDecipheriv('aes-256-gcm', secretKey, b.subarray(0, 12)).setAAD(Buffer.from(id)).setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); };
  const live = (sessions) => Object.fromEntries(Object.entries(sessions ?? {}).filter(([, exp]) => exp > clock()).sort((a, b) => b[1] - a[1]).slice(0, MAX_SESSIONS));

  return {
    async login(googleId) {
      const id = sha(`google:${googleId}`); const secret = randomBytes(32).toString('base64url');
      const doc = await store.upsertAccount(id, (d) => ({ code: null, createdAt: clock(), ...d, sessions: live({ ...d?.sessions, [sha(secret)]: clock() + SESSION }) }));
      return { token: `${id}.${secret}`, code: doc.code ? unwrap(id, doc.code) : null };
    },
    async check(header) {
      const [id, secret] = String(header ?? '').replace(/^Bearer /, '').split('.');
      const doc = /^[a-f0-9]{64}$/.test(id ?? '') && secret ? await store.getAccount(id) : null;
      const mine = secret && Buffer.from(sha(secret));
      const hash = doc && Object.entries(doc.sessions).find(([h, exp]) => exp > clock() && timingSafeEqual(Buffer.from(h), mine))?.[0];
      if (!hash) throw new ApiError(401, 'UNAUTHENTICATED', 'please log in again');
      return { id, hash, doc };
    },
    code: ({ id, doc }) => (doc.code ? unwrap(id, doc.code) : null),
    async setCode({ id }, code) {
      if (typeof code !== 'string' || !CODE.test(code)) throw new ApiError(400, 'VALIDATION_FAILED', 'code is invalid');
      let kept;
      // Do phone ek saath login karein to pehla code hi rehta hai, warna ek ka backup gum ho jata.
      await store.upsertAccount(id, (d) => { kept = d.code ? unwrap(id, d.code) : code; return d.code ? null : { ...d, code: wrap(id, code) }; });
      return kept;
    },
    logout: ({ id, hash }) => store.upsertAccount(id, (d) => { delete d.sessions[hash]; return d; }),
    remove: ({ id }) => store.deleteAccount(id),
  };
}
