/** Phone numbers: digits with an optional leading +, 8–15 digits (Egyptian 01xxxxxxxxx or international). '' if invalid. */
export function normPhone(v) {
    if (typeof v !== 'string')
        return '';
    const ar = '٠١٢٣٤٥٦٧٨٩';
    const s = v.trim().replace(/[٠-٩]/g, (d) => String(ar.indexOf(d))).replace(/[\s\-().]/g, '');
    if (!/^\+?\d{8,15}$/.test(s))
        return '';
    return s;
}
