/**
 * Everything the platform owner controls from the owner console (/admin) without a code change:
 * the site's theme, which features are on, a banner announcement, plan prices, support contact,
 * the policies text and the landing page texts.
 *
 * Stored in servioMeta/public (anyone may read it, only the owner's server function writes it).
 * Per restaurant, the owner can also set restaurants/{rid}.platformTheme and .platformFeatures.
 */

/* ───────────── features ───────────── */

export interface FeatureDef { key: string; ar: string; desc: string; routes: string[] }
/** Switchable features. `routes` = the pages that belong to it (a page path or its prefix). */
export const FEATURES = [
  { key: 'ai', ar: 'المساعد الذكي', desc: 'شات الذكاء الاصطناعي للمدير والمشرف (صفحة المساعد والفقاعة).', routes: ['/ai'] },
  { key: 'payroll', ar: 'المرتبات وفلوسي', desc: 'صفحة المرتبات للمدير وصفحة «فلوسي» للموظف وورق القبض.', routes: ['/payroll', '/pay'] },
  { key: 'sections', ar: 'الأقسام والتشييك', desc: 'الأقسام ومديرين الأقسام وصفحة «قسمي».', routes: ['/sections', '/my-section'] },
  { key: 'requests', ar: 'الطلبات وتبديل الشيفتات', desc: 'طلبات الأجازة وتبديل الوردية بين الزملاء.', routes: ['/requests'] },
  { key: 'offSchedule', ar: 'جدول الإجازات', desc: 'رفع جدول الأجازات لكل قسم.', routes: ['/off-schedule'] },
  { key: 'advances', ar: 'ورقة السلف', desc: 'رفع السلف من الكنترول.', routes: ['/advances'] },
  { key: 'penalties', ar: 'الجزاءات والخصومات', desc: 'تسجيل الجزاءات والخصومات.', routes: ['/penalties'] },
  { key: 'dailyRating', ar: 'التقييم اليومي', desc: 'تقييم المشرف اليومي للموظفين.', routes: ['/daily-rating'] },
  { key: 'hiring', ar: 'التوظيف', desc: 'امتحان وإنترفيو المتقدمين للشغل.', routes: ['/hiring'] },
  { key: 'certificates', ar: 'الشهادات والترقية', desc: 'امتحان الترقية والشهادات.', routes: ['/certificates', '/promotion', '/certificate'] },
  { key: 'mission', ar: 'مهمة الأسبوع', desc: 'المهمة الأسبوعية للموظف.', routes: ['/mission'] },
  { key: 'academy', ar: 'الأكاديمية', desc: 'المسارات والدروس والسيناريوهات.', routes: ['/academy'] },
  { key: 'development', ar: 'التطوير المستمر', desc: 'خطة تطوير كل موظف.', routes: ['/development'] },
  { key: 'checklist', ar: 'شيك ليست الوردية', desc: 'قايمة مهام الوردية.', routes: ['/checklist'] },
  { key: 'leaderboard', ar: 'لوحة الأبطال', desc: 'ترتيب الموظفين.', routes: ['/leaderboard'] },
  { key: 'evaluate', ar: 'التقييم العملي', desc: 'تقييم المشرف العملي للموظف.', routes: ['/evaluate'] },
  { key: 'impact', ar: 'أثر التدريب', desc: 'صفحة أثر التدريب على التشغيل.', routes: ['/impact'] },
  { key: 'teamSkills', ar: 'مهارات الفريق', desc: 'خريطة مهارات الفريق.', routes: ['/team-skills'] },
  { key: 'weekly', ar: 'التقرير الأسبوعي', desc: 'تقرير الأسبوع للمشرف والمدير.', routes: ['/weekly'] },
  { key: 'restaurantProfile', ar: 'ظبّط إيفرا على مطعمك', desc: 'المدير يختار نوع المكان ونوع الخدمة ونظام التقييم، والموقع يتشكّل عليهم. بتظهر في فورم تسجيل المطعم وفي الإعدادات (تاب «مطعمي»).', routes: ['/setup/profile'] },
] as const satisfies readonly FeatureDef[];
export type FeatureKey = (typeof FEATURES)[number]['key'];
export const FEATURE_KEYS = FEATURES.map((f) => f.key) as FeatureKey[];
export const isFeatureKey = (v: unknown): v is FeatureKey => typeof v === 'string' && (FEATURE_KEYS as string[]).includes(v);

/** The feature a page belongs to (longest matching route), or null for core pages that can't be switched off. */
export function featureOfPath(path: string): FeatureKey | null {
  let best: { key: FeatureKey; len: number } | null = null;
  for (const f of FEATURES) for (const r of f.routes) {
    if ((path === r || path.startsWith(r + '/')) && (!best || r.length > best.len)) best = { key: f.key, len: r.length };
  }
  return best?.key ?? null;
}

/** Features that stay off until the platform owner switches them on (built ahead of their launch). */
export const DEFAULT_OFF_FEATURES: readonly FeatureKey[] = ['restaurantProfile'];

/** Is a feature on for this restaurant? The restaurant's own switch wins; else the platform switch; else its default. */
export function featureOn(key: FeatureKey, global: Partial<Record<string, boolean>> | null | undefined, local: Partial<Record<string, boolean>> | null | undefined): boolean {
  const l = local?.[key];
  if (typeof l === 'boolean') return l;
  const g = global?.[key];
  return typeof g === 'boolean' ? g : !DEFAULT_OFF_FEATURES.includes(key);
}
export function featuresOff(global: Partial<Record<string, boolean>> | null | undefined, local: Partial<Record<string, boolean>> | null | undefined): FeatureKey[] {
  return FEATURE_KEYS.filter((k) => !featureOn(k, global, local));
}

/* ───────────── theme ───────────── */

export const FONTS = {
  cairo: { ar: 'Cairo (الأساسي)', css: "'Cairo', system-ui, sans-serif" },
  reem: { ar: 'Reem Kufi (للعناوين)', css: "'Reem Kufi', 'Cairo', sans-serif" },
  tajawal: { ar: 'Tajawal', css: "'Tajawal', 'Cairo', sans-serif" },
  almarai: { ar: 'Almarai', css: "'Almarai', 'Cairo', sans-serif" },
  system: { ar: 'خط الجهاز', css: 'system-ui, sans-serif' },
} as const;
export type FontKey = keyof typeof FONTS;
export const RADII = { sharp: { ar: 'زوايا حادة', px: 8 }, normal: { ar: 'عادي', px: 16 }, round: { ar: 'دايري', px: 26 } } as const;
export type RadiusKey = keyof typeof RADII;

export interface PlatformTheme {
  /** Main colour: headers, buttons, links. */
  primary: string;
  /** Accent colour: rewards, highlights, the second button colour. */
  accent: string;
  /** Page background. */
  canvas: string;
  /** Cards background. */
  surface: string;
  /** Text colour. */
  ink: string;
  /** Font for headings. */
  headFont: FontKey;
  /** Font for body text. */
  bodyFont: FontKey;
  radius: RadiusKey;
  /** Header bar filled with the main colour (like the Saada look) or light. */
  solidHeader: boolean;
}

export const THEME_PRESETS: { id: string; ar: string; theme: PlatformTheme }[] = [
  { id: 'servio', ar: 'IVRA الأساسي', theme: { primary: '#0b4720', accent: '#c98c4b', canvas: '#f4eee8', surface: '#fcf9f6', ink: '#1d1f1c', headFont: 'cairo', bodyFont: 'cairo', radius: 'normal', solidHeader: false } },
  { id: 'emerald', ar: 'زمردي وذهبي', theme: { primary: '#0b4540', accent: '#e0a82e', canvas: '#f7f2e6', surface: '#fffdf8', ink: '#1b1712', headFont: 'reem', bodyFont: 'cairo', radius: 'normal', solidHeader: true } },
  { id: 'navy', ar: 'كحلي وبرتقالي', theme: { primary: '#1f3f78', accent: '#e8833a', canvas: '#f3f6fa', surface: '#ffffff', ink: '#16202e', headFont: 'cairo', bodyFont: 'cairo', radius: 'normal', solidHeader: true } },
  { id: 'wine', ar: 'نبيتي وذهبي', theme: { primary: '#7a1f2b', accent: '#c9922e', canvas: '#f8f1ec', surface: '#fffaf6', ink: '#2a1a17', headFont: 'reem', bodyFont: 'cairo', radius: 'normal', solidHeader: true } },
  { id: 'teal', ar: 'فيروزي حماسي', theme: { primary: '#0e7c7c', accent: '#f08a24', canvas: '#f2f8f8', surface: '#ffffff', ink: '#142222', headFont: 'cairo', bodyFont: 'cairo', radius: 'round', solidHeader: true } },
  { id: 'mono', ar: 'أسود وأبيض', theme: { primary: '#111111', accent: '#8a6a2f', canvas: '#f5f5f4', surface: '#ffffff', ink: '#111111', headFont: 'cairo', bodyFont: 'cairo', radius: 'sharp', solidHeader: false } },
];
export const DEFAULT_THEME = THEME_PRESETS[0].theme;

const HEX = /^#[0-9a-f]{6}$/i;
export function cleanTheme(v: unknown): PlatformTheme | null {
  if (!v || typeof v !== 'object') return null;
  const t = v as Record<string, unknown>;
  const c = (k: string) => (typeof t[k] === 'string' && HEX.test(t[k] as string) ? (t[k] as string).toLowerCase() : null);
  const primary = c('primary'), accent = c('accent'), canvas = c('canvas'), surface = c('surface'), ink = c('ink');
  if (!primary || !accent || !canvas || !surface || !ink) return null;
  const font = (k: string): FontKey => (typeof t[k] === 'string' && t[k] as string in FONTS ? (t[k] as FontKey) : 'cairo');
  return { primary, accent, canvas, surface, ink, headFont: font('headFont'), bodyFont: font('bodyFont'), radius: typeof t.radius === 'string' && t.radius in RADII ? (t.radius as RadiusKey) : 'normal', solidHeader: t.solidHeader === true };
}

/** CSS that paints the whole site in this theme. Applies only to the default look (a person's own pick of another look still wins). */
export function themeCss(t: PlatformTheme): string {
  const S = 'html.pt:not(.ui-focus):not(.ui-calm):not(.ui-play):not(.ui-minimal)';
  const mix = (a: string, p: number, b: string) => `color-mix(in srgb, ${a} ${p}%, ${b})`;
  const r = RADII[t.radius].px;
  const head = FONTS[t.headFont].css, body = FONTS[t.bodyFont].css;
  return [
    `${S}{--canvas:${t.canvas};--surface:${t.surface};--surface-2:${mix(t.primary, 7, t.canvas)};--ink:${t.ink};--muted:${mix(t.ink, 62, t.canvas)};--line:${mix(t.ink, 13, t.canvas)};`,
    `--teal:${t.primary};--teal-2:${mix(t.primary, 72, '#ffffff')};--teal-soft:${mix(t.primary, 13, '#ffffff')};`,
    `--gold:${mix(t.accent, 78, '#000000')};--gold-2:${t.accent};--gold-soft:${mix(t.accent, 18, '#ffffff')};`,
    `--glow-teal:${mix(t.primary, 26, 'transparent')};--glow-gold:${mix(t.accent, 30, 'transparent')};`,
    `--glass-bg:${mix(t.surface, 70, 'transparent')};--glass-strong:${mix(t.surface, 88, 'transparent')};--glass-shadow:0 10px 30px -18px ${mix(t.primary, 45, 'transparent')};--font-display:${head};}`,
    `${S}.dark{--teal:${mix(t.primary, 45, '#ffffff')};--teal-2:${mix(t.primary, 30, '#ffffff')};--teal-soft:${mix(t.primary, 28, '#14171a')};--gold:${mix(t.accent, 80, '#ffffff')};--gold-2:${mix(t.accent, 65, '#ffffff')};--gold-soft:${mix(t.accent, 22, '#14171a')};--glow-teal:${mix(t.primary, 18, 'transparent')};}`,
    `${S} body{font-family:${body};background:var(--canvas)}`,
    `${S} :is(h1,h2,.font-display){font-family:${head}}`,
    `${S} .glass-card{border-radius:${r}px}`,
    `${S} .hero-glass,${S} .hero-gradient{background:linear-gradient(135deg,${mix(t.primary, 80, '#000000')} 0%,${t.primary} 55%,${mix(t.primary, 70, t.accent)} 100%);animation:none}`,
    `${S} .pay-hero{background:linear-gradient(135deg,${mix(t.primary, 80, '#000000')} 0%,${t.primary} 60%,${mix(t.accent, 80, '#000000')} 140%);animation:none}`,
    t.solidHeader ? [
      `${S} header.glass-bar{background:${t.primary};color:#fff;border-color:${mix(t.accent, 35, 'transparent')}}`,
      `${S} header.glass-bar .text-teal{color:${mix(t.accent, 55, '#ffffff')}}`,
      `${S} header.glass-bar .text-muted{color:rgb(255 255 255 / .72)}`,
      `${S} header.glass-bar .border-line{border-color:rgb(255 255 255 / .2)}`,
      `${S} header.glass-bar .bg-canvas{background:rgb(255 255 255 / .1)}`,
      `${S} header.glass-bar :is(button,a):hover{background-color:rgb(255 255 255 / .1)}`,
    ].join('') : '',
  ].join('');
}

/* ───────────── announcement ───────────── */

export interface Announcement {
  id: string;
  text: string;
  tone: 'info' | 'ok' | 'warn';
  /** managers = GM + managers only; everyone = every signed-in person. */
  audience: 'managers' | 'everyone';
  link?: string | null;
  linkLabel?: string | null;
  /** Stops showing after this time; null = until turned off. */
  untilMs?: number | null;
  /** Only these restaurants; empty = all. */
  rids?: string[];
}

/* ───────────── plans / texts ───────────── */

export interface PlanOverride { nameAr?: string; priceEgp?: number; maxEmployees?: number; featuresAr?: string[] }
export interface PolicySection { title: string; items: string[] }
export interface LandingTexts { heroTitle?: string; heroSub?: string; cta?: string }

export interface PublicConfig {
  theme?: PlatformTheme | null;
  features?: Partial<Record<FeatureKey, boolean>>;
  announcement?: Announcement | null;
  plans?: { starter?: PlanOverride; pro?: PlanOverride; extraBranchEgp?: number } | null;
  support?: { email?: string; phone?: string } | null;
  /** null / missing = the built-in policies. */
  policies?: PolicySection[] | null;
  landing?: LandingTexts | null;
  /** Copied from the platform settings so the public pages show the right trial length. */
  trialDays?: number;
  /** When the policies were last edited. */
  policiesAtMs?: number;
  updatedAtMs?: number;
}

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const n = (v: unknown, lo: number, hi: number) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x >= lo && x <= hi ? x : null; };

export function cleanAnnouncement(v: unknown, now = Date.now()): Announcement | null {
  if (!v || typeof v !== 'object') return null;
  const a = v as Record<string, unknown>;
  const text = s(a.text, 400);
  if (!text) return null;
  const link = s(a.link, 300);
  const okLink = link && (/^https?:\/\//.test(link) || /^\/[\w\-/?=&#.]*$/.test(link)) ? link : null;
  const until = a.untilMs == null || a.untilMs === '' ? null : n(a.untilMs, now - 86400000, now + 366 * 86400000);
  return {
    id: s(a.id, 40) || `a${now.toString(36)}`,
    text, tone: a.tone === 'ok' || a.tone === 'warn' ? a.tone : 'info',
    audience: a.audience === 'everyone' ? 'everyone' : 'managers',
    link: okLink, linkLabel: okLink ? s(a.linkLabel, 40) || 'افتح' : null, untilMs: until,
    rids: Array.isArray(a.rids) ? [...new Set(a.rids.map((x) => s(x, 60)).filter(Boolean))].slice(0, 200) : [],
  };
}

function cleanPlan(v: unknown): PlanOverride | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const p = v as Record<string, unknown>;
  const out: PlanOverride = {};
  if (s(p.nameAr, 40)) out.nameAr = s(p.nameAr, 40);
  const price = n(p.priceEgp, 0, 1_000_000); if (price !== null) out.priceEgp = price;
  const max = n(p.maxEmployees, 1, 100_000); if (max !== null) out.maxEmployees = max;
  if (Array.isArray(p.featuresAr)) out.featuresAr = p.featuresAr.map((x) => s(x, 120)).filter(Boolean).slice(0, 12);
  return out;
}

/** Validates one top-level part of the config (the owner console sends one part at a time). Throws an Arabic message. */
export function cleanConfigPart(key: string, v: unknown): unknown {
  switch (key) {
    case 'theme': { if (v === null) return null; const t = cleanTheme(v); if (!t) throw new Error('ألوان الثيم لازم تكون بصيغة #RRGGBB.'); return t; }
    case 'features': {
      const out: Partial<Record<FeatureKey, boolean>> = {};
      if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (isFeatureKey(k) && typeof x === 'boolean') out[k] = x;
      return out;
    }
    case 'announcement': return v === null ? null : cleanAnnouncement(v);
    case 'plans': {
      if (v === null) return null;
      const p = (v ?? {}) as Record<string, unknown>;
      const extra = n(p.extraBranchEgp, 0, 1_000_000);
      return { starter: cleanPlan(p.starter) ?? {}, pro: cleanPlan(p.pro) ?? {}, ...(extra !== null ? { extraBranchEgp: extra } : {}) };
    }
    case 'support': {
      if (v === null) return null;
      const x = (v ?? {}) as Record<string, unknown>;
      const email = s(x.email, 120), phone = s(x.phone, 20).replace(/[^\d+]/g, '');
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('الإيميل مش صحيح.');
      if (phone && !/^\+?\d{8,15}$/.test(phone)) throw new Error('رقم التليفون مش صحيح.');
      return { ...(email ? { email } : {}), ...(phone ? { phone } : {}) };
    }
    case 'policies': {
      if (v === null) return null;
      if (!Array.isArray(v)) throw new Error('السياسات مش مظبوطة.');
      const out = v.map((x) => ({ title: s((x as PolicySection)?.title, 80), items: Array.isArray((x as PolicySection)?.items) ? (x as PolicySection).items.map((i) => s(i, 1200)).filter(Boolean).slice(0, 30) : [] }))
        .filter((x) => x.title && x.items.length).slice(0, 20);
      if (!out.length) throw new Error('لازم قسم واحد على الأقل فيه عنوان وكلام.');
      return out;
    }
    case 'landing': {
      if (v === null) return null;
      const x = (v ?? {}) as Record<string, unknown>;
      const out: LandingTexts = {};
      if (s(x.heroTitle, 120)) out.heroTitle = s(x.heroTitle, 120);
      if (s(x.heroSub, 400)) out.heroSub = s(x.heroSub, 400);
      if (s(x.cta, 40)) out.cta = s(x.cta, 40);
      return out;
    }
    default: throw new Error('جزء غير معروف.');
  }
}
export const CONFIG_PARTS = ['theme', 'features', 'announcement', 'plans', 'support', 'policies', 'landing'] as const;

/** Should this person see the announcement now? */
export function announcementFor(a: Announcement | null | undefined, rid: string | null, isManager: boolean, now = Date.now()): Announcement | null {
  if (!a?.text) return null;
  if (a.untilMs && a.untilMs < now) return null;
  if (a.rids?.length && (!rid || !a.rids.includes(rid))) return null;
  if (a.audience === 'managers' && !isManager) return null;
  return a;
}
