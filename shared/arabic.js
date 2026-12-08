/**
 * Arabic-aware text normalization for search.
 * Required mappings: أ إ آ → ا ، ة → ه ، ى → ي ، ڤ → ف
 * Extra (safe) mappings: ٱ → ا، پ → ب، ؤ → و، ئ → ي، diacritics & tatweel removed,
 * Arabic-Indic digits → Latin digits, Latin lower-cased.
 */
const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;
export function normalizeArabic(input) {
    if (!input)
        return '';
    return input
        .replace(DIACRITICS, '')
        .replace(TATWEEL, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/ڤ/g, 'ف')
        .replace(/پ/g, 'ب')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ي')
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .toLowerCase()
        .replace(/[\s‏‎]+/g, ' ')
        .trim();
}
/** Every whitespace-separated query token must appear in the normalized haystack. */
export function matchesQuery(haystack, query) {
    const q = normalizeArabic(query);
    if (!q)
        return true;
    const h = normalizeArabic(Array.isArray(haystack) ? haystack.join(' ') : haystack);
    return q.split(' ').every((tok) => h.includes(tok));
}
/** Simple relevance score: exact > prefix > contains. */
export function scoreMatch(haystack, query) {
    const h = normalizeArabic(haystack);
    const q = normalizeArabic(query);
    if (!q)
        return 0;
    if (h === q)
        return 100;
    if (h.startsWith(q))
        return 80;
    if (h.split(' ').some((w) => w.startsWith(q)))
        return 60;
    if (h.includes(q))
        return 40;
    return matchesQuery(h, q) ? 20 : 0;
}
export const toArabicDigits = (s) => String(s).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
