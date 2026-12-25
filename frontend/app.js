// Shuruaat: database kholo, screens jodo, alarm aur offline chalao.
import * as db from './js/db.js';
import * as cloud from './js/cloud.js';
import { render, screen } from './js/app-core.js';
import { startAlarm } from './js/alarm.js';
import { setupScan } from './js/scan.js';
import './js/screens/form.js';
import './js/screens/main.js';
import './js/screens/tools.js';
import './js/screens/sehat.js';
import { applySize } from './js/screens/setting.js';
import { empty } from './js/ui.js';

try {
  await db.open();
  applySize();
  await setupScan();
  await render();
  startAlarm();
  db.tidy().catch(() => {});
  db.onChange(() => { clearTimeout(globalThis.syncLater); globalThis.syncLater = setTimeout(() => cloud.syncPlan().catch(() => {}), 1500); });
  cloud.flush();
  addEventListener('online', () => cloud.flush());
} catch (e) {
  console.error(e);
  screen('home', () => ({ title: 'پرائیویٹ ڈاکٹر', help: '', body: empty('khatra', 'ایپ نہیں کھل سکی', 'فون میں جگہ کم ہو سکتی ہے، یا براؤزر Private موڈ میں ہے۔ عام موڈ میں Chrome یا Safari سے کھولیں۔') }));
  render();
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.go) location.hash = e.data.go; });
}
