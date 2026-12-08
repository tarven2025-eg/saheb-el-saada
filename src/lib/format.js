import { monthLabel } from '@shared/dates';
export const fmtNum = (n, digits = 0) => (n == null || Number.isNaN(n) ? '—' : new Intl.NumberFormat('ar-EG-u-nu-latn', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n));
export const fmtMoney = (n) => (n == null ? '—' : `${fmtNum(n, 2)} ج.م`);
export const fmtPct = (n) => (n == null ? '—' : `${fmtNum(n, 1)}%`);
export function tsToDate(t) {
    if (!t)
        return null;
    if (t instanceof Date)
        return t;
    if (typeof t === 'string' || typeof t === 'number') {
        const d = new Date(t);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    const o = t;
    if (typeof o.toDate === 'function')
        return o.toDate();
    if (typeof o.seconds === 'number')
        return new Date(o.seconds * 1000);
    return null;
}
export const fmtDateTime = (t) => { const d = tsToDate(t); return d ? new Intl.DateTimeFormat('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }).format(d) : '—'; };
export const fmtDate = (t) => { const d = tsToDate(t); return d ? new Intl.DateTimeFormat('ar-EG-u-nu-latn', { dateStyle: 'medium' }).format(d) : '—'; };
export const fmtMinutes = (m) => (m == null ? '—' : `${Math.floor(m / 60)}س ${m % 60}د`);
export { monthLabel };
