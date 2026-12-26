import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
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

export default defineConfig({
  plugins: [react(), offlineList()],
  server: { port: 5173 },
  preview: { port: 4173, headers },
});
