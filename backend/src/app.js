import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { ApiError } from './errors.js';
import { medDay, prune, todayStatus } from './time.js';
import * as check from './validate.js';

const sha = (v) => createHash('sha256').update(v).digest('hex');
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const DAY = 86_400_000;
const MAX_WATCHERS = 6;

export function createApp({ store, worker, accounts, google, push, vapidPublicKey, origins, log, limits = true, clock = Date.now }) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use((req, res, next) => {
    const { origin } = req.headers;
    res.setHeader('Vary', 'Origin');
    if (origin && origins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE');
      res.setHeader('Access-Control-Allow-Headers', 'content-type,authorization,x-write-key');
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  });
  app.use((req, res, next) => { // raasta, jawab aur waqt. Na token, na data, na IP
    const from = Date.now();
    res.on('finish', () => { if (req.path !== '/healthz') log('request', { method: req.method, route: req.route?.path ?? 'none', status: res.statusCode, ms: Date.now() - from }); });
    next();
  });
  const limiter = (windowMs, limit) => (limits
    ? rateLimit({ windowMs, limit, keyGenerator: (q) => ipKeyGenerator(q.headers['cf-connecting-ip'] ?? q.ip), // Render ke aage Cloudflare hai
      standardHeaders: 'draft-8', legacyHeaders: false, handler: (_q, r) => r.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'slow down and try again later' } }) })
    : (_q, _r, n) => n());

  app.get('/healthz', (_req, res) => res.json({ ok: true }));
  app.use('/api', limiter(60_000, 90));
  const strict = limiter(15 * 60_000, 20);
  const backupBody = express.json({ limit: '11mb' });
  const smallBody = express.json({ limit: '32kb' });
  app.use((req, res, next) => (req.path.startsWith('/api/backup/') ? backupBody : smallBody)(req, res, next));

  const auth = async (req, _res, next) => {
    const [id, secret] = (req.headers.authorization ?? '').replace(/^Bearer /, '').split('.');
    const device = /^[a-f0-9]{32}$/.test(id ?? '') && secret ? await store.getDevice(id) : null;
    if (!device || !same(device.tokenHash, sha(secret))) throw new ApiError(401, 'UNAUTHENTICATED', 'device is not registered');
    req.deviceId = id;
    req.device = device;
    next();
  };
  const change = async (id, fn) => {
    const d = await store.updateDevice(id, (doc) => worker.refresh(fn(doc), clock()));
    if (!d) throw new ApiError(404, 'NOT_FOUND', 'device not found');
    await worker.syncWake();
    return d;
  };

  app.get('/api/config', (_req, res) => res.json({ vapidPublicKey }));

  app.post('/api/devices', strict, async (req, res) => {
    const sub = check.subscription(req.body?.subscription);
    const tz = check.timezone(req.body?.tz);
    const id = randomBytes(16).toString('hex');
    const secret = randomBytes(32).toString('base64url');
    await store.createDevice(id, { tokenHash: sha(secret), sub, tz, reminders: [], grace: 60, watchers: [], watching: [], done: {}, sent: {}, nextAt: null, createdAt: clock() });
    res.status(201).json({ id, token: `${id}.${secret}` });
  });

  app.put('/api/device', auth, async (req, res) => {
    const b = req.body ?? {};
    const patch = {};
    if (b.subscription !== undefined) patch.sub = check.subscription(b.subscription);
    if (b.tz !== undefined) patch.tz = check.timezone(b.tz);
    if (b.reminders !== undefined) patch.reminders = check.reminders(b.reminders);
    if (b.grace !== undefined) patch.grace = check.grace(b.grace);
    const d = await change(req.deviceId, (doc) => ({ ...doc, ...patch }));
    res.json({ reminders: d.reminders.length, nextAt: d.nextAt, watchers: d.watchers.length });
  });

  app.delete('/api/device', auth, async (req, res) => {
    await store.deleteDevice(req.deviceId);
    await worker.syncWake();
    res.status(204).end();
  });

  app.post('/api/device/test', strict, auth, async (req, res) => {
    const result = await push(req.device.sub, { kind: 'test' });
    if (result !== 'sent') throw new ApiError(502, 'PUSH_FAILED', 'push service did not accept the message');
    res.json({ sent: true });
  });

  app.post('/api/device/done', auth, async (req, res) => {
    const m = check.doneMark(req.body);
    await change(req.deviceId, (d) => {
      const id = `${m.day}|${m.slot}`;
      d.done = prune(d.done, medDay(clock(), d.tz));
      if (m.done) d.done[id] = clock(); else delete d.done[id];
      return d;
    });
    res.json({ ok: true });
  });

  app.post('/api/family/invite', strict, auth, async (req, res) => {
    for (let i = 0; i < 5; i++) {
      const code = String(randomInt(0, 100_000_000)).padStart(8, '0');
      if (await store.putInvite(code, { deviceId: req.deviceId, exp: clock() + DAY })) return res.status(201).json({ code, expiresAt: clock() + DAY });
    }
    throw new ApiError(503, 'TRY_AGAIN', 'could not make a code');
  });

  app.post('/api/family/join', strict, auth, async (req, res) => {
    const invite = await store.takeInvite(check.inviteCode(req.body?.code));
    if (!invite || invite.exp < clock() || invite.deviceId === req.deviceId) throw new ApiError(404, 'CODE_NOT_FOUND', 'code is wrong or expired');
    const patient = await store.getDevice(invite.deviceId);
    if (!patient) throw new ApiError(404, 'CODE_NOT_FOUND', 'code is wrong or expired');
    if (patient.watchers.length >= MAX_WATCHERS && !patient.watchers.includes(req.deviceId)) throw new ApiError(409, 'TOO_MANY_WATCHERS', 'this patient already has the most watchers allowed');
    await change(invite.deviceId, (d) => ({ ...d, watchers: [...new Set([...d.watchers, req.deviceId])] }));
    await change(req.deviceId, (d) => ({ ...d, watching: [...new Set([...d.watching, invite.deviceId])] }));
    res.json({ patient: invite.deviceId });
  });

  app.get('/api/family/status', auth, async (req, res) => {
    const list = await Promise.all(req.device.watching.map(async (id) => {
      const d = await store.getDevice(id);
      return d?.watchers.includes(req.deviceId) ? { patient: id, slots: todayStatus(d, clock()) } : null;
    }));
    res.json({ patients: list.filter(Boolean), watchers: req.device.watchers.length });
  });

  app.delete('/api/family/watchers', auth, async (req, res) => {
    await change(req.deviceId, (d) => ({ ...d, watchers: [] }));
    res.status(204).end();
  });

  /* Google login: marzi se. Baghair login ke bhi sab kuch chalta hai. */
  const ours = (v) => { let u; try { u = new URL(v); } catch { u = null; } if (!u || !origins.includes(u.origin) || u.pathname !== '/') throw new ApiError(400, 'VALIDATION_FAILED', 'address is not ours'); return u; };
  app.post('/api/auth/google/start', strict, async (req, res) => res.json(await google.start(`${ours(req.body?.returnTo).origin}/`)));
  app.post('/api/auth/google/finish', strict, async (req, res) => {
    const { callback, sessionId } = req.body ?? {};
    if (typeof callback !== 'string' || callback.length > 4000 || typeof sessionId !== 'string' || !/^[\w-]{8,200}$/.test(sessionId)) throw new ApiError(400, 'VALIDATION_FAILED', 'login answer is invalid');
    const { googleId, name, email } = await google.finish(ours(callback).href, sessionId);
    res.json({ ...(await accounts.login(googleId)), name, email });
  });
  const member = async (req, _res, next) => { req.member = await accounts.check(req.headers.authorization); next(); };
  app.get('/api/account', member, (req, res) => res.json({ code: accounts.code(req.member) }));
  app.put('/api/account/code', strict, member, async (req, res) => res.json({ code: await accounts.setCode(req.member, req.body?.code) }));
  app.post('/api/account/logout', member, async (req, res) => { await accounts.logout(req.member); res.status(204).end(); });
  app.delete('/api/account', strict, member, async (req, res) => { await accounts.remove(req.member); res.status(204).end(); });

  // Backup phone par hi lock hota hai. Yahan sirf band data aata hai, chaabi kabhi nahi aati.
  const backupId = (req) => check.hex64(req.params.id, 'id');
  const writeKey = (req) => sha(check.hex64(req.headers['x-write-key'], 'write key'));

  app.put('/api/backup/:id', strict, async (req, res) => {
    const id = backupId(req);
    const writeHash = writeKey(req);
    const data = check.cipherText(req.body?.data);
    const old = await store.getBackupMeta(id);
    if (old && !same(old.writeHash, writeHash)) throw new ApiError(404, 'NOT_FOUND', 'backup not found');
    const { stamp = null, bases } = req.body;
    if (stamp !== null && !/^[\w-]{8,64}$/.test(stamp)) throw new ApiError(400, 'VALIDATION_FAILED', 'stamp is invalid');
    // Doosre phone ka naya backup chupke se na mite: bhejne wala bataye ke us ne aakhri kaunsa dekha tha.
    if (old && Array.isArray(bases) && !bases.includes(old.stamp ?? null)) throw new ApiError(409, 'NEWER_BACKUP', 'another phone saved a newer backup');
    const updatedAt = clock();
    await store.putBackup(id, { writeHash, updatedAt, stamp }, data);
    res.json({ updatedAt });
  });
  app.get('/api/backup/:id', strict, async (req, res) => {
    const b = await store.getBackup(backupId(req));
    if (!b) throw new ApiError(404, 'NOT_FOUND', 'backup not found');
    res.json({ data: b.data, updatedAt: b.updatedAt, stamp: b.stamp ?? null });
  });
  app.delete('/api/backup/:id', strict, async (req, res) => {
    const id = backupId(req);
    const writeHash = writeKey(req);
    const old = await store.getBackupMeta(id);
    if (!old || !same(old.writeHash, writeHash)) throw new ApiError(404, 'NOT_FOUND', 'backup not found');
    await store.deleteBackup(id);
    res.status(204).end();
  });

  app.use((_req, _res, next) => next(new ApiError(404, 'NOT_FOUND', 'no such address')));
  app.use((err, req, res, _next) => {
    const known = err instanceof ApiError;
    const status = known ? err.status : err.type === 'entity.too.large' ? 413 : err.type === 'entity.parse.failed' ? 400 : 500;
    if (status >= 500) log('request_failed', { method: req.method, route: req.route?.path, error: err.message });
    const code = known ? err.code : status === 413 ? 'TOO_LARGE' : status === 400 ? 'BAD_JSON' : 'INTERNAL';
    res.status(status).json({ error: { code, message: known ? err.message : status === 500 ? 'something went wrong' : 'request could not be read' } });
  });
  return app;
}
