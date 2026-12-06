/**
 * Servio AI setup: the manager uploads the menu PDF and describes how the restaurant works;
 * Claude reads both and the restaurant is configured (menu, service/tax, profile) automatically.
 */
import Anthropic from '@anthropic-ai/sdk';
import { getStorage } from 'firebase-admin/storage';
import { callable, callerOf, db, tenantRoot, currentRid, FieldValue, HttpsError, audit, str } from './common';

const ANTHROPIC_SECRET = 'ANTHROPIC_API_KEY';
const SETUP_MODEL = 'claude-sonnet-5-5';

const bil = { type: 'object', properties: { ar: { type: 'string' }, en: { type: 'string' } }, required: ['ar', 'en'] };
const SETUP_TOOL: Anthropic.Tool = {
  name: 'save_restaurant_setup',
  description: 'Save the restaurant menu and profile exactly as printed in the menu PDF and described by the manager. Never invent prices or items.',
  input_schema: {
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
            categoryId: { type: 'string' }, nameAr: { type: 'string' }, nameEn: { type: 'string' }, price: { type: 'number' }, page: { type: 'integer' },
            descAr: { type: 'string' }, descEn: { type: 'string' }, components: { type: 'array', items: bil }, serves: { type: 'integer' },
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

export const setupRestaurantAI = callable<{ menuPath?: string; description: string }, { categories: number; items: number; summaryAr: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const rid = currentRid()!;
  const description = str(r.data.description, 8000);
  const menuPath = str(r.data.menuPath, 300);
  if (!menuPath && description.length < 20) throw new HttpsError('invalid-argument', 'ارفع المنيو أو اكتب وصف للمطعم.');
  if (menuPath && !menuPath.startsWith(`restaurants/${rid}/setup/`)) throw new HttpsError('permission-denied', 'ملف غير مسموح.');
  if (!process.env[ANTHROPIC_SECRET]) throw new HttpsError('failed-precondition', 'الذكاء الاصطناعي مش متفعّل على السيرفر لسه.');

  const content: Anthropic.ContentBlockParam[] = [];
  if (menuPath) {
    const file = getStorage().bucket().file(menuPath);
    const [meta] = await file.getMetadata();
    const [buf] = await file.download();
    const type = String(meta.contentType ?? 'application/pdf');
    if (type === 'application/pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buf.toString('base64') } });
    else if (/^image\/(png|jpeg|webp)$/.test(type)) content.push({ type: 'image', source: { type: 'base64', media_type: type as 'image/png', data: buf.toString('base64') } });
  }
  const rest = await tenantRoot().get();
  content.push({ type: 'text', text: `اسم المطعم: ${rest.get('name')}\nوصف المدير لطريقة الشغل:\n${description || '(مفيش وصف)'}\n\nاستخرج المنيو كامل كما هو مطبوع (الأسعار بالظبط، صفحة كل صنف)، وملف تعريف المطعم من الوصف. لو مفيش منيو مرفق رجّع categories و items فاضيين. سجّل النتيجة بأداة save_restaurant_setup.` });

  const client = new Anthropic({ apiKey: process.env[ANTHROPIC_SECRET] });
  let out: SetupInput;
  try {
    const msg = await client.messages.stream({
      model: SETUP_MODEL, max_tokens: 32000,
      system: 'You configure a restaurant-training platform. Transcribe the menu faithfully in Arabic and English; never guess missing prices, skip unreadable items. Write profile text in Egyptian Arabic.',
      tools: [{ ...SETUP_TOOL, eager_input_streaming: true } as Anthropic.Tool],
      tool_choice: { type: 'tool', name: SETUP_TOOL.name },
      messages: [{ role: 'user', content }],
    }).finalMessage();
    if (msg.stop_reason === 'max_tokens') throw new HttpsError('resource-exhausted', 'المنيو كبير جدًا. قسّمه لملفين وارفعهم واحد ورا التاني.');
    const tool = msg.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
    if (!tool || !validSetup(tool.input)) throw new HttpsError('internal', 'مقدرناش نقرا المنيو. جرّب ملف أوضح.');
    out = tool.input;
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    if (e instanceof Anthropic.RateLimitError) throw new HttpsError('resource-exhausted', 'ضغط كبير دلوقتي، جرّب بعد دقيقة.');
    if (e instanceof Anthropic.APIError) throw new HttpsError('unavailable', 'خدمة الذكاء الاصطناعي مش متاحة دلوقتي، جرّب تاني.');
    throw e;
  }

  const catIds = new Set(out.categories.map((x) => x.id));
  const items = out.items.filter((i) => catIds.has(i.categoryId) && i.price >= 0).map((i, n) => ({ ...i, id: slug(i.nameEn || i.nameAr, n), currency: out.profile.currency || 'EGP' }));
  if (items.length || !menuPath) {
    if (items.length) await db.collection('menu').doc('current').set({ categories: out.categories, items, source: menuPath, updatedAt: FieldValue.serverTimestamp(), updatedBy: c.uid });
  }
  const p = out.profile;
  if (p.serviceRatePercent != null || p.taxRatePercent != null) {
    await db.collection('systemSettings').doc('billing').set({
      ...(p.serviceRatePercent != null ? { serviceRatePercent: p.serviceRatePercent } : {}),
      ...(p.taxRatePercent != null ? { taxRatePercent: p.taxRatePercent } : {}),
      verified: false, notes: 'مستخرجة تلقائيًا من المنيو — راجعها.',
    }, { merge: true });
  }
  await db.collection('systemSettings').doc('general').set({ restaurantNameAr: rest.get('name') }, { merge: true });
  await tenantRoot().update({ setup: { status: 'done', description, profile: p, menuItems: items.length, at: FieldValue.serverTimestamp() } });
  await audit(c, 'restaurant.setup_ai', 'restaurant', rid, { items: items.length, categories: out.categories.length });
  return { categories: out.categories.length, items: items.length, summaryAr: p.summaryAr };
}, { secrets: [ANTHROPIC_SECRET], timeoutSeconds: 540, memory: '1GiB' });
