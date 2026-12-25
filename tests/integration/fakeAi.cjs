// Loaded into the emulators only (see "test:integration"): answers in the AI's place, so setting up a menu can be tested
// end to end without a key and for free. The marker written in the description picks the answer.
const real = globalThis.fetch;
const sections = (of) => [
  { id: 'plates', nameAr: `أطباق ${of}`, nameEn: 'Plates', group: 'food', page: 1 },
  { id: 'house_drinks', nameAr: `مشروبات ${of}`, nameEn: 'House drinks', group: 'drinks', page: 2 },
  { id: 'sides', nameAr: `جانبيات ${of}`, nameEn: 'Sides', group: 'food', page: 2 },
];
const item = (nameAr, nameEn, price, parts, categoryId = 'plates') => ({
  categoryId, nameAr, nameEn, price, page: 1, descAr: `${nameAr} مع ${parts.join(' و')}`, components: parts.map((x) => ({ ar: x, en: x })),
});
const profile = (service, tax) => ({
  cuisineAr: 'فرنسي', serviceStyleAr: 'فرنسي', currency: 'EGP', serviceRatePercent: service, taxRatePercent: tax, positionsAr: ['كابتن'], rulesAr: [], summaryAr: 'ملخص',
});
const ANSWERS = {
  'MENU-MAIN': { profile: profile(12, 14), categories: sections('الرئيسي'), items: [
    item('كشري الرئيسي', 'Main Koshary', 90, ['رز', 'عدس', 'تقلية']), item('ملوخية الرئيسي', 'Main Molokhia', 120, ['ملوخية', 'أرانب', 'كزبرة']),
    item('فتة الرئيسي', 'Main Fatta', 150, ['لحمة', 'عيش', 'خل']), item('سوبيا الرئيسي', 'Main Sobia', 40, ['جوز هند', 'لبن', 'سكر'], 'house_drinks')] },
  // An opening night: a set menu that prints no prices.
  'MENU-OPENING': { profile: profile(20, 5), categories: sections('الافتتاح'), items: [
    item('محار الافتتاح', 'Opening Scallops', null, ['محار', 'زبدة', 'كراث']), item('بط الافتتاح', 'Opening Duck', null, ['بط', 'برتقال', 'بطاطس']),
    item('سوفليه الافتتاح', 'Opening Souffle', null, ['بيض', 'شوكولاتة', 'كريمة']), item('كوكتيل الافتتاح', 'Opening Cocktail', null, ['ليمون', 'نعناع', 'صودا'], 'house_drinks')] },
  NOTHING: { profile: profile(null, null), categories: [], items: [] },
};
globalThis.fetch = async (url, opts) => {
  if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return real(url, opts);
  const asked = JSON.stringify(JSON.parse(opts.body).contents);
  const answer = ANSWERS[Object.keys(ANSWERS).find((k) => asked.includes(k)) ?? 'NOTHING'];
  // The summary repeats the name it was given, so a test can see whose name that was.
  const args = { ...answer, profile: { ...answer.profile, summaryAr: `ملخص ${asked.match(/اسم المطعم: ([^\\"]*)/)?.[1]}` } };
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ functionCall: { name: 'save_restaurant_setup', args } }] }, finishReason: 'STOP' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
};
