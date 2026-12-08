import { csvRows } from '@shared/dailySheet';

/** Reads an uploaded Excel (.xlsx) or CSV file into rows of cells. */
export async function readRows(file: File): Promise<unknown[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser');
    return (await readSheet(file)) as unknown[][];
  }
  if (/\.(csv|txt)$/i.test(file.name)) return csvRows(await file.text());
  if (/\.xls$/i.test(file.name)) throw new Error('الملف ده بصيغة Excel قديمة (.xls). افتحه واحفظه بصيغة .xlsx وارفعه تاني.');
  throw new Error('الملف لازم يكون Excel (.xlsx) أو CSV.');
}

/** Same as readRows, but for .xlsx it also returns each cell's background colour (attendance sheets mark late / absent with colours). */
export async function readRowsWithFills(file: File): Promise<{ rows: unknown[][]; fills?: (string | null)[][] }> {
  if (/\.xlsx$/i.test(file.name)) {
    try {
      const { readXlsxGrid } = await import('./xlsxColors');
      return readXlsxGrid(await file.arrayBuffer());
    } catch { /* fall back to the plain reader */ }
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
