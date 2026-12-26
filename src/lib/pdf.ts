/**
 * Puts one picture on one PDF page, with no extra library.
 * The receipt is drawn by the browser first, so Urdu letters join correctly, which small PDF libraries get wrong.
 */
export function pictureToPdf(canvas: HTMLCanvasElement, widthMm: number, title: string): Blob {
  const jpeg = Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]), (c) => c.charCodeAt(0));
  const w = (widthMm / 25.4) * 72;
  const h = (w * canvas.height) / canvas.width;
  const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} 0 0 cm /Im0 Do Q`;
  const safeTitle = title.replace(/[^\x20-\x7e]/g, '').replace(/[\\()]/g, '\\$&');

  const parts: (string | Uint8Array<ArrayBuffer>)[] = [];
  const offsets: number[] = [];
  let size = 0;
  const add = (p: string | Uint8Array<ArrayBuffer>) => {
    parts.push(p);
    size += p.length;
  };
  const object = (body: string, stream?: string | Uint8Array<ArrayBuffer>) => {
    offsets.push(size);
    add(`${offsets.length} 0 obj\n${body}\n`);
    if (stream) {
      add('stream\n');
      add(stream);
      add('\nendstream\n');
    }
    add('endobj\n');
  };

  add('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w.toFixed(2)} ${h.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );
  object(
    `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
    jpeg,
  );
  object(`<< /Length ${content.length} >>`, content);
  object(`<< /Title (${safeTitle}) /Producer (Nuskha) >>`);
  const table = size;
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${table}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
