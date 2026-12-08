/** CSV with UTF-8 BOM (Excel-friendly Arabic) + TXT helpers. */
export function toCsv(rows) {
    const esc = (v) => {
        const s = v == null ? '' : String(v);
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
}
export function toTxtReport(title, sections) {
    const bar = '='.repeat(60);
    return [bar, title, bar, ...sections.flatMap((s) => ['', `■ ${s.heading}`, '-'.repeat(40), ...s.lines]), '', bar].join('\r\n');
}
