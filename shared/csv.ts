/** CSV with UTF-8 BOM (Excel-friendly Arabic) + TXT helpers. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
}

export function toTxtReport(title: string, sections: { heading: string; lines: string[] }[]): string {
  const bar = '='.repeat(60);
  return [bar, title, bar, ...sections.flatMap((s) => ['', `■ ${s.heading}`, '-'.repeat(40), ...s.lines]), '', bar].join('\r\n');
}
