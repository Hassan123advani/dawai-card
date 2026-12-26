import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import { liveHandler } from './server/live.ts';
import { memoryRooms } from './server/rooms.ts';
import vercel from './vercel.json' with { type: 'json' };

// `npm run preview` sends the same security headers as the live site,
// so a header that would break the prescription reader shows up before release.
const headers = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));

/** Writes the names of all built files into the offline worker, so every page opens without internet. */
const offlineList = (): Plugin => ({
  name: 'offline-list',
  apply: 'build',
  closeBundle() {
    const files = readdirSync('dist/assets').map((f) => `/assets/${f}`);
    const release = createHash('sha256').update(files.join()).update(readFileSync('dist/index.html')).digest('hex').slice(0, 10);
    const worker = readFileSync('dist/sw.js', 'utf8');
    const done = worker.replace("RELEASE = 'dev'", `RELEASE = '${release}'`).replace('ASSETS = []', `ASSETS = ${JSON.stringify(files)}`);
    if (!done.includes(release) || !done.includes(files[0])) throw new Error('public/sw.js no longer has the lines this step fills in');
    writeFileSync('dist/sw.js', done);
  },
});

/** On this computer `/api/live` keeps shared practices in memory. The live site runs the same code with the real database. */
const localLive = (): Plugin => {
  const handle = liveHandler(memoryRooms());
  const answer = async (req: IncomingMessage, res: ServerResponse) => {
    const parts: Buffer[] = [];
    for await (const part of req) parts.push(part as Buffer);
    const headers = Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : []));
    const body = req.method === 'POST' ? Buffer.concat(parts) : undefined;
    const reply = await handle(new Request(`http://${req.headers.host}/api/live`, { method: req.method, headers, body }));
    res.writeHead(reply.status, Object.fromEntries(reply.headers));
    res.end(await reply.text());
  };
  // Nothing may be returned here: Vite would run it as a second step.
  return {
    name: 'local-live',
    configureServer(server) {
      server.middlewares.use('/api/live', answer);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/live', answer);
    },
  };
};

export default defineConfig({
  plugins: [react(), offlineList(), localLive()],
  server: { port: 5173 },
  preview: { port: 4173, headers },
});
