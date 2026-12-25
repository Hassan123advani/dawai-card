// Chhota local server: node tests/serve.mjs, phir http://localhost:5173 kholein.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../frontend/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const { headers } = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));
const csp = headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value.replace('https://dawai-card-api.onrender.com', 'http://localhost:8787');
createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html';
  if (p.startsWith('..')) { r.writeHead(400).end(); return; }
  try { const b = await readFile(join(root, p)); r.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream', 'content-security-policy': csp }).end(b); } catch { r.writeHead(404, { 'content-type': 'text/plain' }).end('nahi mila'); }
}).listen(5173, () => console.log('http://localhost:5173'));
