import { csvRows } from '@shared/dailySheet';

const BROKEN = 'الملف ده مش Excel سليم. افتحه في Excel واعمل «حفظ باسم» بصيغة .xlsx وارفعه تاني.';
const OLD_XLS = 'الملف ده بصيغة Excel قديمة (.xls). افتحه واحفظه بصيغة .xlsx وارفعه تاني.';
const isOle = (h: Uint8Array) => h[0] === 0xd0 && h[1] === 0xcf && h[2] === 0x11 && h[3] === 0xe0;
/** An OLE file is either a password-locked .xlsx (has an "EncryptionInfo" stream) or an old .xls. */
function isLockedXlsx(buf: ArrayBuffer) {
  const u = new Uint8Array(buf);
  const key = 'EncryptionInfo';
  outer: for (let i = 0; i + key.length * 2 <= u.length; i++) {
    for (let k = 0; k < key.length; k++) if (u[i + k * 2] !== key.charCodeAt(k) || u[i + k * 2 + 1] !== 0) continue outer;
    return true;
  }
  return false;
}

/** Reads an uploaded Excel (.xlsx) or CSV file into rows of cells. */
export async function readRows(file: File): Promise<unknown[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const buf = await file.arrayBuffer();
    if (isOle(new Uint8Array(buf.slice(0, 4)))) return (await readRowsWithFills(file)).rows; // locked file: asks for the password
    try {
      const { readSheet } = await import('read-excel-file/browser');
      return (await readSheet(new Blob([buf]))) as unknown[][];
    } catch { throw new Error(BROKEN); }
  }
  if (/\.(csv|txt)$/i.test(file.name)) return csvRows(await file.text());
  if (/\.xls$/i.test(file.name)) throw new Error(OLD_XLS);
  throw new Error('الملف لازم يكون Excel (.xlsx) أو CSV.');
}

let lastPassword = '';
const b64 = (buf: ArrayBuffer) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => bad(r.error); r.readAsDataURL(new Blob([buf])); });
const unb64 = (s: string) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };

/**
 * Same as readRows, but for .xlsx it also returns each cell's background colour (attendance sheets mark late / absent with colours).
 * A password-protected file asks for its password (opened on the server, nothing kept). With several tabs, the tab of
 * `month` (e.g. "شهر 12") is read, or `sheet` when given.
 */
export async function readRowsWithFills(file: File, opts: { month?: number; sheet?: string } = {}): Promise<{ rows: unknown[][]; fills?: (string | null)[][]; sheets?: string[]; sheet?: string }> {
  if (/\.xlsx?$/i.test(file.name)) {
    let buf = await file.arrayBuffer();
    const h = new Uint8Array(buf.slice(0, 4));
    if (isOle(h)) {
      if (!isLockedXlsx(buf)) throw new Error(OLD_XLS);
      // Locked file (or very old .xls): try the last password, then ask.
      const { call } = await import('./firebase');
      const data = await b64(buf);
      let pw = lastPassword;
      for (let tries = 0; ; tries++) {
        if (!pw) pw = window.prompt(tries ? 'الباسورد غلط — اكتبه تاني:' : 'الملف عليه باسورد — اكتبه:') ?? '';
        if (!pw) throw new Error('الملف عليه باسورد. اكتب الباسورد عشان نفتحه.');
        try { buf = unb64((await call<{ data: string }>('unlockXlsx', { data, password: pw })).data); lastPassword = pw; break; }
        catch (e) { if (tries >= 2 || !/الباسورد غلط/.test(String((e as Error)?.message ?? ''))) throw e; pw = ''; }
      }
    }
    try {
      const { readXlsxGrid, listXlsxSheets, defaultSheet } = await import('./xlsxColors');
      const sheets = listXlsxSheets(buf);
      const sheet = opts.sheet && sheets.includes(opts.sheet) ? opts.sheet : defaultSheet(sheets, opts.month);
      return { ...readXlsxGrid(buf, sheet), sheets, sheet };
    } catch { /* fall back to the plain reader */ }
    if (/\.xls$/i.test(file.name)) throw new Error(OLD_XLS);
    try {
      const { readSheet } = await import('read-excel-file/browser');
      return { rows: (await readSheet(new Blob([buf]))) as unknown[][] };
    } catch { throw new Error(BROKEN); }
  }
  return { rows: await readRows(file) };
}

/** Downloads a CSV (with BOM so Excel shows Arabic correctly). */
export function downloadCsv(name: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
