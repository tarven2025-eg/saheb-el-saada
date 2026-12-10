/**
 * Minimal .xlsx reader that keeps each cell's background colour (read-excel-file drops styles).
 * Attendance sheets are often marked with colours: red = late, light green = permission, black = absent.
 * Returns values exactly where they sit in the sheet (row/column from the cell reference).
 */
import { unzipSync, strFromU8 } from 'fflate';

export interface XlsxGrid { rows: unknown[][]; fills: (string | null)[][] }

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, '&');
const texts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unesc(m[1])).join('');

/** Excel's legacy indexed palette (only the entries people actually pick). */
const INDEXED: Record<number, string> = {
  8: '000000', 9: 'FFFFFF', 10: 'FF0000', 11: '00FF00', 12: '0000FF', 13: 'FFFF00', 17: '008000', 42: 'CCFFCC', 50: '99CC00', 51: 'FFCC00', 52: 'FF9900', 53: 'FF6600', 57: '339966',
};

function applyTint(hex: string, tint: number) {
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const t = c.map((v) => Math.round(tint < 0 ? v * (1 + tint) : v + (255 - v) * tint));
  return t.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function colIndex(ref: string) {
  const letters = ref.match(/^[A-Z]+/)?.[0] ?? 'A';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Sheet (tab) names in workbook order. */
export function listXlsxSheets(buf: ArrayBuffer): string[] {
  const files = unzipSync(new Uint8Array(buf), { filter: (f) => f.name === 'xl/workbook.xml' });
  const wb = files['xl/workbook.xml'] ? strFromU8(files['xl/workbook.xml']) : '';
  return [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => unesc(attr(m[0], 'name') ?? ''));
}

/**
 * The tab to read when none is chosen: the one named after the current month ("شهر 12", "12", "ديسمبر"),
 * else the first. Attendance workbooks keep one tab per month.
 */
export function defaultSheet(names: string[], month = new Date().getMonth() + 1): string | undefined {
  const AR = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];
  const n = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[أإآ]/g, 'ا').trim();
  return names.find((x) => new RegExp(`(^|\\D)0?${month}(\\D|$)`).test(n(x))) ?? names.find((x) => n(x).includes(AR[month - 1])) ?? names[0];
}

export function readXlsxGrid(buf: ArrayBuffer, sheetName?: string): XlsxGrid {
  const files = unzipSync(new Uint8Array(buf));
  const get = (p: string) => (files[p] ? strFromU8(files[p]) : '');
  const wb = get('xl/workbook.xml');
  const rels = get('xl/_rels/workbook.xml.rels');
  const tags = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => m[0]);
  const tag = (sheetName != null ? tags.find((t) => unesc(attr(t, 'name') ?? '') === sheetName) : undefined) ?? tags[0] ?? '';
  const firstRid = attr(tag, 'r:id');
  const target = firstRid ? attr(rels.match(new RegExp(`<Relationship\\b[^>]*Id="${firstRid}"[^>]*>`))?.[0] ?? '', 'Target') : undefined;
  const sheetPath = target ? (target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`) : 'xl/worksheets/sheet1.xml';
  const sheet = get(sheetPath) || get('xl/worksheets/sheet1.xml');

  const shared = [...get('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));

  // Theme colours (for fills chosen from the theme palette).
  const theme = get('xl/theme/theme1.xml');
  const scheme = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map((k) => {
    const block = theme.match(new RegExp(`<a:${k}>([\\s\\S]*?)</a:${k}>`))?.[1] ?? '';
    return block.match(/(?:srgbClr val|lastClr)="([0-9A-Fa-f]{6})"/)?.[1]?.toUpperCase() ?? null;
  });

  const styles = get('xl/styles.xml');
  const colorOf = (tag: string | undefined): string | null => {
    if (!tag) return null;
    const rgb = attr(tag, 'rgb');
    const tint = Number(attr(tag, 'tint') ?? 0);
    let hex: string | null = null;
    if (rgb) hex = rgb.slice(-6).toUpperCase();
    else if (attr(tag, 'theme') != null) hex = scheme[Number(attr(tag, 'theme'))] ?? null;
    else if (attr(tag, 'indexed') != null) hex = INDEXED[Number(attr(tag, 'indexed'))] ?? null;
    return hex && tint ? applyTint(hex, tint) : hex;
  };
  const fills = [...(styles.match(/<fills\b[^>]*>([\s\S]*?)<\/fills>/)?.[1] ?? '').matchAll(/<fill>([\s\S]*?)<\/fill>|<fill\/>/g)].map((m) => {
    const body = m[1] ?? '';
    const pattern = attr(body.match(/<patternFill\b[^>]*>/)?.[0] ?? '', 'patternType');
    if (pattern && pattern !== 'none' && pattern !== 'gray125') {
      const fg = body.match(/<fgColor\b[^>]*\/?>/)?.[0];
      // A solid fill with no colour (or indexed 64 = system foreground) is black.
      if (pattern === 'solid' && (!fg || attr(fg, 'indexed') === '64')) return '000000';
      return colorOf(fg) ?? colorOf(body.match(/<bgColor\b[^>]*\/?>/)?.[0]);
    }
    const grad = body.match(/<stop\b[^>]*>[\s\S]*?<color\b[^>]*\/?>/)?.[0];
    return grad ? colorOf(grad.match(/<color\b[^>]*\/?>/)?.[0]) : null;
  });
  const xfFill = [...(styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? '').matchAll(/<xf\b[^>]*>/g)].map((m) => fills[Number(attr(m[0], 'fillId') ?? 0)] ?? null);

  const rows: unknown[][] = [];
  const fillGrid: (string | null)[][] = [];
  for (const rm of sheet.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g)) {
    const r = Number(attr(rm[1] ?? rm[3] ?? '', 'r') ?? rows.length + 1) - 1;
    const rowStyle = attr(rm[1] ?? rm[3] ?? '', 's');
    const vals: unknown[] = rows[r] ?? [];
    const fl: (string | null)[] = fillGrid[r] ?? [];
    for (const cm of (rm[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = cm[1];
      const ref = attr(a, 'r');
      const ci = ref ? colIndex(ref) : vals.length;
      const t = attr(a, 't');
      const body = cm[2] ?? '';
      const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let val: unknown = null;
      if (t === 's' && v != null) val = shared[Number(v)] ?? '';
      else if (t === 'inlineStr') val = texts(body);
      else if (t === 'str') val = v != null ? unesc(v) : '';
      else if (t === 'b') val = v === '1';
      else if (v != null && v !== '') val = Number(v);
      vals[ci] = val;
      const s = attr(a, 's') ?? rowStyle;
      fl[ci] = s != null ? xfFill[Number(s)] ?? null : null;
    }
    rows[r] = vals;
    fillGrid[r] = fl;
  }
  for (let i = 0; i < rows.length; i++) { rows[i] ??= []; fillGrid[i] ??= []; }
  return { rows, fills: fillGrid };
}
