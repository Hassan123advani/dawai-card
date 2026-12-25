import * as webpush from 'web-push';
import { createAccounts, googleClient } from './accounts.js';
import { createApp } from './app.js';
import { firestoreStore } from './store-firestore.js';
import { createWorker } from './worker.js';

const env = process.env;
const needed = ['FRONTEND_URL', 'FIREBASE_API_KEY', 'FIREBASE_PROJECT_ID', 'FIREBASE_USER', 'FIREBASE_PASSWORD', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT', 'ACCOUNT_KEY'];
const missing = needed.filter((k) => !env[k]);
if (missing.length) { console.error(`Missing settings: ${missing.join(', ')}`); process.exit(1); }

const log = (event, data = {}) => console.log(JSON.stringify({ at: new Date().toISOString(), event, ...data }));
webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

async function push(sub, payload) {
  try {
    await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 2700, urgency: 'high', timeout: 10_000 });
    return 'sent';
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) return 'gone';
    log('push_failed', { status: e.statusCode ?? null });
    return 'failed';
  }
}

const store = await firestoreStore(env);
const worker = createWorker({ store, push, log });
const app = createApp({ store, worker, push, accounts: createAccounts({ store, key: env.ACCOUNT_KEY }), google: googleClient(env.FIREBASE_API_KEY, log), vapidPublicKey: env.VAPID_PUBLIC_KEY, origins: env.FRONTEND_URL.split(',').map((s) => s.trim()), log });

const tick = () => worker.tick().catch((e) => log('tick_failed', { error: e.message }));
await worker.syncWake().catch((e) => log('wake_failed', { error: e.message }));
setInterval(tick, 30_000).unref();
tick();

// Render ka free server 15 minute khamoshi ke baad so jata hai. Jab yaad dehani qareeb ho to khud ko jagaye rakho.
if (env.RENDER_EXTERNAL_URL) {
  setInterval(() => {
    const at = worker.nextWake();
    if (at && at - Date.now() < 40 * 60_000) fetch(`${env.RENDER_EXTERNAL_URL}/healthz`, { signal: AbortSignal.timeout(10_000) }).catch(() => {});
  }, 8 * 60_000).unref();
}

const server = app.listen(Number(env.PORT ?? 8787), () => log('started', { port: Number(env.PORT ?? 8787) }));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
