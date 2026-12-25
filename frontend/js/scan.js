// Dabbe ka 2D barcode. Support na ho to button nazar hi nahi aata.
import { $, html, ic, toast } from './ui.js';

let formats = null;
export async function setupScan() { try { const have = await globalThis.BarcodeDetector?.getSupportedFormats(); formats = have?.filter((f) => ['data_matrix', 'qr_code', 'code_128', 'ean_13'].includes(f)) ?? null; if (!formats?.includes('data_matrix')) formats = null; } catch { formats = null; } }
export const canScan = () => Boolean(formats && navigator.mediaDevices?.getUserMedia);
export async function scan() {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }); } catch { toast('کیمرے کی اجازت نہیں ملی۔ براؤزر کی ترتیبات میں کیمرے کی اجازت دیں۔', { kind: 'bad', seconds: 7 }); return null; }
  const layer = $('#layer'); const app = $('#app'); app.inert = true;
  layer.innerHTML = String(html`<div class="sheet" role="dialog" aria-modal="true" aria-label="بارکوڈ سکین"><div class="sheet-in"><h2>ڈبے کا چوکور بارکوڈ دکھائیں</h2><video playsinline muted></video><button type="button" class="btn">${ic('nahi')}<span>بند کریں</span></button></div></div>`);
  const video = $('video', layer); video.srcObject = stream; await video.play().catch(() => {});
  const detector = new BarcodeDetector({ formats });
  return new Promise((ok) => {
    let on = true;
    const end = (v) => { if (!on) return; on = false; stream.getTracks().forEach((t) => t.stop()); layer.innerHTML = ''; app.inert = false; removeEventListener('hashchange', shut); ok(v); };
    const shut = () => end(null); addEventListener('hashchange', shut); $('button', layer).onclick = shut;
    (async function look() { while (on) { try { const [c] = await detector.detect(video); if (c?.rawValue) return end(c.rawValue); } catch { /* video abhi tayyar nahi */ } await new Promise((r) => setTimeout(r, 250)); } })();
  });
}
