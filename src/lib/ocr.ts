import type Tesseract from 'tesseract.js';
import { readLine, tightDose, type Box, type OcrLine } from './parse';

/**
 * Reads text from a picture inside the browser (Tesseract, a neural text reader). The picture is never uploaded.
 * It is good with printed and neat writing and weak with fast handwriting, which is why every row
 * goes through a check screen before anything is saved.
 *
 * To use a stronger reader later, write another function with this same signature
 * (for example one that calls your own server) and swap it in `readImage`.
 */
export type Reader = (picture: HTMLCanvasElement, onProgress: (done: number) => void) => Promise<OcrLine[]>;

/** The smallest program that uses SIMD. Browsers without it (before about 2021 to 2023) get the slower engine. */
const SIMD = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
]);
const ENGINE = () => `/ocr/tesseract-core${WebAssembly.validate(SIMD) ? '-simd' : ''}-lstm.wasm.js`;

/** Same name as in public/sw.js, which serves these files when there is no internet. Raise it when the engine is upgraded. */
const OCR_CACHE = 'nuskha-ocr-7';
const READY = 0.2;
const STALLED = 60_000;

/**
 * The reader is about 7 MB. It is fetched once, with real progress, and kept on the phone,
 * so the next prescription can be read without internet.
 */
async function getReader(onProgress: (done: number) => void) {
  const files = ['/ocr/worker.min.js', '/ocr/eng.traineddata.gz', ENGINE()];
  const kept = await caches.open(OCR_CACHE).catch(() => null);
  for (const [i, file] of files.entries()) {
    if (!(await kept?.match(file))) {
      const answer = await fetch(file);
      if (!answer.ok) throw new Error(`Could not get ${file}`);
      if (kept) await kept.put(file, answer).catch(() => undefined);
      else await answer.arrayBuffer();
    }
    onProgress(((i + 1) / files.length) * READY);
  }
}

export const browserReader: Reader = async (picture, onProgress) => {
  await getReader(onProgress);
  const { createWorker, PSM } = await import('tesseract.js');

  // The engine can stop without an error on a phone that runs out of memory. Give up instead of waiting forever.
  let timer = 0;
  let giveUp: (e: Error) => void = () => {};
  const stalled = new Promise<never>((_, reject) => (giveUp = reject));
  const alive = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => giveUp(new Error('The reader stopped')), STALLED);
  };
  alive();

  let reached = READY;
  const starting = createWorker('eng', 1, {
    workerPath: `${location.origin}/ocr/worker.min.js`,
    corePath: location.origin + ENGINE(),
    langPath: `${location.origin}/ocr`,
    workerBlobURL: false,
    gzip: true,
    logger: (m) => {
      alive();
      if (m.status === 'recognizing text') onProgress((reached = Math.max(reached, 0.3 + m.progress * 0.6)));
    },
    errorHandler: (e) => giveUp(new Error(String(e))),
  });
  try {
    return await Promise.race([starting.then((worker) => readWith(worker, PSM, picture, onProgress)), stalled]);
  } finally {
    window.clearTimeout(timer);
    // Also stops an engine that hung. Closing it must never hide the result or the error above.
    void starting.then((worker) => worker.terminate()).catch(() => undefined);
  }
};

async function readWith(
  worker: Tesseract.Worker,
  PSM: typeof Tesseract.PSM,
  picture: HTMLCanvasElement,
  onProgress: (done: number) => void,
): Promise<OcrLine[]> {
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN, preserve_interword_spaces: '1' });
  const { data } = await worker.recognize(picture, {}, { blocks: true, text: false });
  const box = (b: Box): Box => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });
  const lines = (data.blocks ?? [])
    .flatMap((b) => b.paragraphs)
    .flatMap((p) => p.lines)
    .map((l): OcrLine => ({
      text: l.text.trim(),
      confidence: l.confidence,
      box: box(l.bbox),
      words: l.words.map((w) => ({ text: w.text, confidence: w.confidence, box: box(w.bbox) })),
    }))
    .filter((l) => l.text);

  // Second look: where the dose was not read, enlarge just that part and expect only digits, plus signs
  // and the strokes a handwritten 1 is mistaken for. Two sizes must agree, or the dose stays empty.
  const unclear = lines.filter((l) => readLine(l)?.sure.dose === 'unsure');
  if (unclear.length) {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, tessedit_char_whitelist: '0123+|][lI/' });
    for (const l of unclear) {
      const looks: string[] = [];
      for (const scale of [1.5, 2.5]) {
        const part = enlarge(picture, l, scale);
        if (part) looks.push((await worker.recognize(part, {}, { text: true })).data.text);
      }
      const doses = [...new Set(looks.map(tightDose).filter((d) => d !== null))];
      if (doses.length === 1) l.closer = doses[0];
    }
  }
  onProgress(1);
  return lines;
}

/**
 * The part of the line that holds the dose: after the strength (or the name), and before the number of days.
 * Leaving the days out matters. Read as digits only, "1+0+ 3 days" would look like "1+0+3".
 */
function doseSpan(l: OcrLine): [number, number] {
  const unit = l.words.findIndex((w) => /(?:mg|mcg|ml|iu)[.,]?$/i.test(w.text));
  const word = unit >= 0 ? unit : l.words.reduce((last, w, i) => (i < 4 && /^[a-z][a-z\-0-9]{2,}/i.test(w.text) ? i : last), 0);
  const left = Math.max(0, l.words[word].box.x1 + 4);
  const days = l.words.findIndex((w, i) => i > word && /^\S{0,2}(?:days?|dys|din|weeks?|wks?|months?)\b/i.test(w.text));
  if (days < 0) return [left, l.box.x1 + 12];
  const number = /^\D/.test(l.words[days].text) && days - 1 > word ? l.words[days - 1] : l.words[days];
  return [left, number.box.x0 - 6];
}

function enlarge(picture: HTMLCanvasElement, l: OcrLine, scale: number): HTMLCanvasElement | null {
  const [left, right] = doseSpan(l);
  const pad = Math.round((l.box.y1 - l.box.y0) * 0.35);
  const top = Math.max(0, l.box.y0 - pad);
  const w = Math.min(picture.width, right) - left;
  const h = Math.min(picture.height, l.box.y1 + pad) - top;
  if (w < 30 || h < 8) return null;
  const margin = 30;
  const out = document.createElement('canvas');
  out.width = Math.round(w * scale) + margin * 2;
  out.height = Math.round(h * scale) + margin * 2;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, left, top, w, h, margin, margin, out.width - margin * 2, out.height - margin * 2);
  return out;
}

const WORK_WIDTH = 1600;

/** Loads a photo the right way up and at a size the reader likes. */
export async function toCanvas(file: Blob): Promise<HTMLCanvasElement> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('not-an-image');
  }
  const scale = Math.min(2, WORK_WIDTH / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** Grey, with shadows evened out, so blue ink on a badly lit photo becomes dark on light. */
export function cleanUp(source: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = source;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;

  // Paper brightness per tile: the bright end of each tile is the paper, whatever the lighting.
  const T = 48;
  const cols = Math.ceil(w / T);
  const rows = Math.ceil(h / T);
  const paper = new Float32Array(cols * rows);
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const seen: number[] = [];
      for (let y = ty * T; y < Math.min(h, (ty + 1) * T); y += 3)
        for (let x = tx * T; x < Math.min(w, (tx + 1) * T); x += 3) {
          const i = (y * w + x) * 4;
          // Red channel weighs most: blue pen ink is darkest there.
          seen.push(px[i] * 0.6 + px[i + 1] * 0.3 + px[i + 2] * 0.1);
        }
      seen.sort((a, b) => a - b);
      paper[ty * cols + tx] = Math.max(60, seen[Math.floor(seen.length * 0.85)] ?? 255);
    }
  }
  const at = (cx: number, cy: number) => paper[Math.min(rows - 1, Math.max(0, cy)) * cols + Math.min(cols - 1, Math.max(0, cx))];
  for (let y = 0; y < h; y++) {
    const fy = y / T - 0.5;
    const y0 = Math.floor(fy);
    const wy = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = x / T - 0.5;
      const x0 = Math.floor(fx);
      const wx = fx - x0;
      const base = (at(x0, y0) * (1 - wx) + at(x0 + 1, y0) * wx) * (1 - wy) + (at(x0, y0 + 1) * (1 - wx) + at(x0 + 1, y0 + 1) * wx) * wy;
      const i = (y * w + x) * 4;
      const v = ((px[i] * 0.6 + px[i + 1] * 0.3 + px[i + 2] * 0.1) / base) * 255;
      const c = Math.max(0, Math.min(255, (v - 110) * 1.9));
      px[i] = px[i + 1] = px[i + 2] = c;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export const readImage = (picture: HTMLCanvasElement, onProgress: (done: number) => void) => browserReader(cleanUp(picture), onProgress);

/** Cuts one line out of the picture, so the person can compare it with what was read. */
export function cropLine(picture: HTMLCanvasElement, box: Box): string {
  const padY = Math.max(10, (box.y1 - box.y0) * 0.45);
  const padX = 24;
  const x = Math.max(0, box.x0 - padX);
  const y = Math.max(0, box.y0 - padY);
  const w = Math.min(picture.width, box.x1 + padX) - x;
  const h = Math.min(picture.height, box.y1 + padY) - y;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d')!.drawImage(picture, x, y, w, h, 0, 0, w, h);
  return out.toDataURL('image/jpeg', 0.85);
}

/** Small copy for keeping. A phone photo would fill the browser's storage. */
export function smallCopy(picture: HTMLCanvasElement, width = 720): string {
  const scale = Math.min(1, width / picture.width);
  const out = document.createElement('canvas');
  out.width = Math.round(picture.width * scale);
  out.height = Math.round(picture.height * scale);
  out.getContext('2d')!.drawImage(picture, 0, 0, out.width, out.height);
  return out.toDataURL('image/jpeg', 0.7);
}
