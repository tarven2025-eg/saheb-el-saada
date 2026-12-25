/**
 * IVRA AI setup: the manager uploads the menu PDF and describes how the restaurant works;
 * Gemini reads both and the restaurant is configured (menu, service/tax, profile) automatically.
 */
import { DEFAULT_BRANCH } from '../../shared/roles';
import { forgetMenu } from './menu';
import { draftMenuQuestions } from './bank';
import { geminiKey } from './keys';
import { geminiGenerate, GEMINI_SECRET, type GPart, type GTool } from './gemini';
import { getStorage } from 'firebase-admin/storage';
import { callable, callerOf, db, tenantRoot, currentRid, FieldValue, HttpsError, audit, str, assertFileMatches, assertAllBranches, callerBranch, forgetBranchContent, withContentBranch } from './common';


const bil = { type: 'object', properties: { ar: { type: 'string' }, en: { type: 'string' } }, required: ['ar', 'en'] };
const SETUP_TOOL: GTool = {
  name: 'save_restaurant_setup',
  description: 'Save the restaurant menu and profile exactly as printed in the menu PDF and described by the manager. Never invent prices or items.',
  parametersJsonSchema: {
    type: 'object',
    properties: {
      profile: {
        type: 'object',
        properties: {
          cuisineAr: { type: 'string', description: 'نوع المطبخ بالعربي' },
          serviceStyleAr: { type: 'string', description: 'طريقة الخدمة (أمريكي، بوفيه، تيك أواي…)' },
          currency: { type: 'string', description: 'ISO code, e.g. EGP, SAR, AED, USD' },
          serviceRatePercent: { type: ['number', 'null'] },
          taxRatePercent: { type: ['number', 'null'] },
          positionsAr: { type: 'array', items: { type: 'string' }, description: 'الوظائف الموجودة في المطعم' },
          rulesAr: { type: 'array', items: { type: 'string' }, description: 'قواعد شغل مهمة لازم الفريق يتدرب عليها' },
          summaryAr: { type: 'string', description: 'ملخص قصير عن المطعم وطريقة شغله' },
        },
        required: ['cuisineAr', 'serviceStyleAr', 'currency', 'summaryAr', 'rulesAr', 'positionsAr'],
      },
      categories: {
        type: 'array',
        items: { type: 'object', properties: { id: { type: 'string', description: 'snake_case latin' }, nameAr: { type: 'string' }, nameEn: { type: 'string' }, group: { type: 'string', enum: ['food', 'drinks', 'addons'] }, page: { type: 'integer' }, noteAr: { type: 'string' } }, required: ['id', 'nameAr', 'nameEn', 'group', 'page'] },
      },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            categoryId: { type: 'string' }, nameAr: { type: 'string', description: 'اسم الصنف بحروف عربي زي ما هو مطبوع. لو المنيو كاتب الاسم إنجليزي بس: نفس الاسم بحروف عربي زي ما الموظف هينطقه قدام الضيف (Salmon Tartare Crostini = سالمون تارتار كروستيني)، من غير ترجمة ومن غير حروف إنجليزي، إلا لو وصف المدير طالب غير كده' }, nameEn: { type: 'string' }, price: { type: ['number', 'null'], description: 'السعر المطبوع بالظبط، و null لو المنيو مش كاتب سعر للصنف' }, page: { type: 'integer' },
            descAr: { type: 'string' }, descEn: { type: 'string' }, components: { type: 'array', items: bil, description: 'مكونات الصنف من وصفه، وبنفس الكلمات العربي المطبوعة لو المنيو كاتبها' }, serves: { type: 'integer' },
          },
          required: ['categoryId', 'nameAr', 'nameEn', 'price', 'page'],
        },
      },
    },
    required: ['profile', 'categories', 'items'],
  },
};

type SetupInput = {
  profile: { cuisineAr: string; serviceStyleAr: string; currency: string; serviceRatePercent?: number | null; taxRatePercent?: number | null; positionsAr: string[]; rulesAr: string[]; summaryAr: string };
  categories: { id: string; nameAr: string; nameEn: string; group: 'food' | 'drinks' | 'addons'; page: number; noteAr?: string }[];
  items: { categoryId: string; nameAr: string; nameEn: string; price: number; page: number; descAr?: string; descEn?: string; components?: { ar: string; en: string }[]; serves?: number }[];
};

function validSetup(v: unknown): v is SetupInput {
  const x = v as SetupInput;
  return !!x && typeof x.profile === 'object' && Array.isArray(x.categories) && Array.isArray(x.items)
    && x.items.every((i) => typeof i.nameAr === 'string' && typeof i.price === 'number' && typeof i.categoryId === 'string');
}

const slug = (s: string, i: number) => (s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'item') + `_${i}`;

type MenuFile = { mimeType: string; data: string; name?: string };
const OK_TYPES = /^(application\/pdf|image\/(png|jpeg|webp))$/;
const MAX_TOTAL_B64 = 9_500_000; // callable requests are capped at 10 MB

export const setupRestaurantAI = callable<{ menuPath?: string; files?: MenuFile[]; description: string; branchId?: string | null }, { categories: number; items: number; summaryAr: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  // A branch (not the main one) can be set up on its own: its own menu, service and billing.
  const branchId = r.data.branchId && r.data.branchId !== DEFAULT_BRANCH.id ? str(r.data.branchId, 60) : null;
  if (!branchId) assertAllBranches();
  else if (callerBranch() && callerBranch() !== branchId) throw new HttpsError('permission-denied', 'تقدر تجهّز فرعك بس.');
  const bRef = branchId ? db.collection('branches').doc(branchId) : null;
  const bSnap = bRef ? await bRef.get() : null;
  if (bRef && !bSnap?.exists) throw new HttpsError('not-found', 'الفرع ده مش موجود.');
  const rid = currentRid()!;
  const description = str(r.data.description, 8000);
  const menuPath = str(r.data.menuPath, 300);
  const files = (Array.isArray(r.data.files) ? r.data.files : []).slice(0, 60).filter((f) => f && typeof f.data === 'string' && OK_TYPES.test(String(f.mimeType)));
  if (files.reduce((n, f) => n + f.data.length, 0) > MAX_TOTAL_B64) throw new HttpsError('invalid-argument', 'الملفات كبيرة. حدّث الصفحة وجرب تاني.');
  const hasMenu = !!menuPath || files.length > 0;
  if (!hasMenu && description.length < 20) throw new HttpsError('invalid-argument', 'ارفع المنيو أو اكتب وصف للمطعم.');
  if (menuPath && !menuPath.startsWith(`restaurants/${rid}/setup/`)) throw new HttpsError('permission-denied', 'ملف غير مسموح.');
  if (!(await geminiKey())) throw new HttpsError('failed-precondition', 'الذكاء الاصطناعي لسه متفعلش: صاحب المنصة لازم يحط مفتاح Gemini.');

  const content: GPart[] = [];
  if (menuPath) {
    const file = getStorage().bucket().file(menuPath);
    const [meta] = await file.getMetadata();
    const [buf] = await file.download();
    const type = String(meta.contentType ?? 'application/pdf');
    if (type === 'application/pdf' || /^image\/(png|jpeg|webp)$/.test(type)) content.push({ inlineData: { mimeType: type, data: buf.toString('base64') } });
  }
  for (const f of files) content.push({ inlineData: { mimeType: assertFileMatches(f.mimeType, f.data), data: f.data } });
  const rest = await tenantRoot().get();
  // A branch with its own menu may trade under its own name: its profile is written about it, not about the restaurant it belongs to.
  content.push({ text: `اسم المطعم: ${bSnap?.get('nameAr') ?? rest.get('name')}\nوصف المدير لطريقة الشغل:\n${description || '(مفيش وصف)'}\n\nاستخرج المنيو كامل كما هو مطبوع (الأسعار بالظبط، صفحة كل صنف)، وملف تعريف المطعم من الوصف. لو مفيش منيو مرفق رجّع categories و items فاضيين. سجّل النتيجة بأداة save_restaurant_setup.` });

  const res = await geminiGenerate({
    system: 'You configure a restaurant-training platform. Transcribe the menu faithfully in Arabic and English; never guess missing prices, skip unreadable items. An item with no printed price (a set menu, a tasting menu, an opening night) is still an item: return it with price null. Write profile text in Egyptian Arabic.',
    contents: [{ role: 'user', parts: content }], tools: [SETUP_TOOL], forceTool: SETUP_TOOL.name, maxOutputTokens: 60000, timeoutMs: 500000,
  });
  if (res.finishReason === 'MAX_TOKENS') throw new HttpsError('resource-exhausted', 'المنيو كبير جدًا. قسّمه لملفين وارفعهم واحد ورا التاني.');
  const input = res.calls[0]?.args;
  // Items without a printed price are kept (price 0 = shown as «من غير سعر», never asked about).
  const rows = (input as { items?: { price?: number | null }[] } | undefined)?.items;
  if (Array.isArray(rows)) for (const i of rows) if (i && i.price == null) i.price = 0;
  if (!validSetup(input)) throw new HttpsError('internal', 'مقدرناش نقرا المنيو. جرّب ملف أوضح.');
  const out: SetupInput = input;

  const catIds = new Set(out.categories.map((x) => x.id));
  // A branch's dishes carry the branch in their id: a price or recipe the manager changes on one menu never touches another.
  const items = out.items.filter((i) => catIds.has(i.categoryId) && i.price >= 0).map((i, n) => ({ ...i, id: slug(i.nameEn || i.nameAr, n) + (branchId ? `_${branchId}` : ''), currency: out.profile.currency || 'EGP' }));
  if (items.length || !hasMenu) {
    if (items.length) await db.collection('menu').doc(branchId ?? 'current').set({ categories: out.categories, items, source: menuPath, updatedAt: FieldValue.serverTimestamp(), updatedBy: c.uid });
  }
  const p = out.profile;
  const billRef = db.collection('systemSettings').doc(branchId ? `billing_${branchId}` : 'billing');
  // Rates the owner typed himself in the branch's setup win over what was read from the menu.
  const typed = !!branchId && !!(await billRef.get()).get('updatedBy');
  if (!typed && (p.serviceRatePercent != null || p.taxRatePercent != null)) {
    await billRef.set({
      ...(p.serviceRatePercent != null ? { serviceRatePercent: p.serviceRatePercent } : {}),
      ...(p.taxRatePercent != null ? { taxRatePercent: p.taxRatePercent } : {}),
      verified: false, notes: 'مستخرجة تلقائيًا من المنيو — راجعها.',
    }, { merge: true });
  }
  if (bRef) {
    const menuItems = items.length || (bSnap?.get('setup.menuItems') as number | undefined) || 0; // a description alone keeps the menu uploaded before
    await bRef.set({ content: 'own', setup: { status: 'done', description, profile: p, menuItems, at: FieldValue.serverTimestamp() } }, { merge: true });
    forgetBranchContent(branchId!);
    forgetMenu(`${rid}/${branchId}`);
    // Its question bank, from its own dishes. The setup stands even if this fails: the bank page has a button for it.
    if (items.length) await withContentBranch(branchId, () => draftMenuQuestions(c.uid, true)).catch((e) => console.warn('branch bank', branchId, e));
  } else {
    await db.collection('systemSettings').doc('general').set({ restaurantNameAr: rest.get('name') }, { merge: true });
    await tenantRoot().update({ setup: { status: 'done', description, profile: p, menuItems: items.length, at: FieldValue.serverTimestamp() } });
    forgetMenu(rid);
  }
  await audit(c, 'restaurant.setup_ai', branchId ? 'branch' : 'restaurant', branchId ?? rid, { items: items.length, categories: out.categories.length });
  return { categories: out.categories.length, items: items.length, summaryAr: p.summaryAr };
}, { secrets: [GEMINI_SECRET], timeoutSeconds: 540, memory: '1GiB' });
