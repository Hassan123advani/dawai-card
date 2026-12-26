/** Saves text as a file on the person's own device. */
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

type Cell = string | number | null | undefined;

/** A cell that starts with = + - @ is run as a formula by Excel. The leading quote stops that. */
const cell = (v: Cell) => {
  let s = String(v ?? '');
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (head: string[], rows: Cell[][]) => [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');

/** The BOM makes Excel read Urdu letters correctly. */
export const downloadCsv = (name: string, head: string[], rows: Cell[][]) =>
  download(name, `\uFEFF${toCsv(head, rows)}`, 'text/csv;charset=utf-8');

export const downloadJson = (name: string, data: unknown) => download(name, JSON.stringify(data, null, 2), 'application/json');
