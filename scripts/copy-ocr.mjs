// Copies the OCR engine into public/ocr so prescriptions are read inside the browser,
// with no outside server and no internet needed after the first load.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const out = 'public/ocr';
mkdirSync(out, { recursive: true });
const jobs = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
];
for (const [from, to] of jobs) if (existsSync(from)) cpSync(from, join(out, to));
const core = 'node_modules/tesseract.js-core';
if (existsSync(core)) {
  for (const f of readdirSync(core)) if (/lstm.*\.wasm\.js$/.test(f)) cpSync(join(core, f), join(out, f));
}
