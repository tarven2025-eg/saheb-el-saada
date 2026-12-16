/**
 * Owner console: the controls that change the whole site without code —
 * theme, feature switches, announcement, plan prices, support contact, landing texts, policies,
 * plus per-restaurant theme / switches and a read-only look inside a restaurant.
 */
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Megaphone, Palette, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { usePlatformConfig } from '@/lib/platformConfig';
import { Alert, Badge, Button, Card, Checkbox, Input, Select, Spinner, Tabs, Textarea, cx, useToast } from '@/components/ui';
import {
  DEFAULT_THEME, FEATURES, FONTS, RADII, THEME_PRESETS, cleanTheme, featureOn,
  type Announcement, type FeatureKey, type FontKey, type PlatformTheme, type PolicySection, type RadiusKey,
} from '@shared/platformConfig';
import { PLANS, EXTRA_BRANCH_EGP, basePlans, fmtEgp } from '@shared/plans';
import { SUPPORT } from '@shared/support';
import { ADJ_KINDS } from '@shared/pay';
import { positionById, roleLabel, type AccessRole } from '@shared/roles';
import { defaultPolicies } from '@/pages/Policies';

export type RestaurantLite = { id: string; name: string; featureOverrides?: Record<string, boolean>; hasTheme?: boolean };

function Title({ title, sub }: { title: string; sub?: string }) {
  return <div className="mb-4"><h1 className="text-2xl font-black">{title}</h1>{sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}</div>;
}

/** Saves one part of the public settings. */
function useSaveConfig() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const save = useCallback(async (part: string, value: unknown, ok: string) => {
    setBusy(part);
    try { await call('platformAction', { action: 'config', part, value }); toast('ok', ok); return true; }
    catch (e) { toast('error', errorMessage(e)); return false; }
    finally { setBusy(null); }
  }, [toast]);
  return { save, busy };
}

/* ───────────────────────── theme ───────────────────────── */

const mix = (a: string, p: number, b: string) => `color-mix(in srgb, ${a} ${p}%, ${b})`;

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** A small copy of the site painted in the theme, so the owner sees it before saving. */
export function ThemePreview({ t }: { t: PlatformTheme }) {
  const vars = {
    '--canvas': t.canvas, '--surface': t.surface, '--surface-2': mix(t.primary, 7, t.canvas), '--ink': t.ink, '--muted': mix(t.ink, 62, t.canvas), '--line': mix(t.ink, 13, t.canvas),
    '--teal': t.primary, '--teal-soft': mix(t.primary, 13, '#ffffff'), '--gold': mix(t.accent, 78, '#000000'), '--gold-2': t.accent, '--gold-soft': mix(t.accent, 18, '#ffffff'),
    fontFamily: FONTS[t.bodyFont].css, color: t.ink,
  } as CSSProperties;
  const r = RADII[t.radius].px;
  const head = { fontFamily: FONTS[t.headFont].css };
  return (
    <div style={vars} className="overflow-hidden rounded-2xl border border-line bg-canvas shadow-sm" dir="rtl">
      <div className="flex items-center gap-2 border-b px-3 py-2" style={t.solidHeader ? { background: t.primary, color: '#fff', borderColor: 'transparent' } : { background: t.surface, borderColor: mix(t.ink, 13, t.canvas) }}>
        <span className="grid size-7 place-items-center rounded-lg text-xs font-black" style={{ background: t.accent, color: t.primary }}>م</span>
        <span className="font-bold" style={{ ...head, color: t.solidHeader ? mix(t.accent, 55, '#ffffff') : t.primary }}>اسم المطعم</span>
        <span className="ms-auto text-[11px]" style={{ opacity: 0.75 }}>الرئيسية · التدريب · فلوسي</span>
      </div>
      <div className="space-y-3 p-3">
        <div className="p-4 text-white" style={{ borderRadius: r, background: `linear-gradient(135deg, ${mix(t.primary, 80, '#000000')}, ${t.primary} 55%, ${mix(t.primary, 70, t.accent)})` }}>
          <p className="text-lg font-black" style={head}>صباح الخير يا أحمد 👋</p>
          <p className="text-xs opacity-80">فاضلك 3 أسئلة في تدريب النهارده</p>
          <span className="mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold" style={{ background: t.accent, color: t.primary }}>ابدأ التدريب</span>
        </div>
        <div className="border border-line bg-surface p-3" style={{ borderRadius: r }}>
          <div className="flex items-center justify-between"><p className="font-bold" style={head}>مهمة الأسبوع</p><span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-bold text-gold">+50 نقطة</span></div>
          <p className="mt-1 text-xs text-muted">اعرض طبق اليوم على 10 ترابيزات.</p>
          <div className="mt-2 h-2 rounded-full bg-surface-2"><div className="h-2 w-2/3 rounded-full bg-teal" /></div>
        </div>
        <div className="flex gap-2">
          <span className="rounded-xl bg-teal px-3 py-1.5 text-xs font-bold text-white">زرار أساسي</span>
          <span className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-bold">زرار تاني</span>
          <span className="rounded-xl bg-teal-soft px-3 py-1.5 text-xs font-bold text-teal">اختيار</span>
        </div>
      </div>
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [txt, setTxt] = useState(value);
  useEffect(() => setTxt(value), [value]);
  return (
    <label className="flex items-center gap-2 rounded-xl border border-line p-2">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="size-10 shrink-0 cursor-pointer rounded-lg border border-line bg-transparent p-0.5" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold leading-snug">{label}</span>
        <Input dir="ltr" className="mt-1 h-8 w-full text-xs" value={txt} onChange={(e) => { setTxt(e.target.value); if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase()); }} />
      </span>
    </label>
  );
}

/** Theme editor used for the whole platform and for one restaurant. */
export function ThemeEditor({ initial, saving, onSave, onReset, resetLabel }: { initial: PlatformTheme; saving: boolean; onSave: (t: PlatformTheme) => void; onReset?: () => void; resetLabel?: string }) {
  const [t, setT] = useState<PlatformTheme>(initial);
  useEffect(() => setT(initial), [initial]);
  const set = <K extends keyof PlatformTheme>(k: K, v: PlatformTheme[K]) => setT((x) => ({ ...x, [k]: v }));
  const warn = [
    contrast('#ffffff', t.primary) < 4.5 && 'الكلام الأبيض على اللون الأساسي هيبقى صعب يتقري — اختار لون أغمق.',
    contrast(t.ink, t.canvas) < 7 && 'لون الكلام قريب من لون الخلفية — الموظفين هيتعبوا في القراية.',
    contrast(t.ink, t.surface) < 7 && 'لون الكلام قريب من لون الكروت.',
  ].filter(Boolean) as string[];
  const changed = JSON.stringify(t) !== JSON.stringify(initial);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-sm font-bold">ابدأ من شكل جاهز</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {THEME_PRESETS.map((p) => (
              <button key={p.id} type="button" onClick={() => setT(p.theme)} className={cx('flex items-center gap-2 rounded-xl border-2 p-2 text-start text-sm font-semibold', JSON.stringify(p.theme) === JSON.stringify(t) ? 'border-teal bg-teal-soft' : 'border-line hover:border-teal')}>
                <span className="flex overflow-hidden rounded-md border border-line">{[p.theme.primary, p.theme.accent, p.theme.canvas].map((c) => <span key={c} className="block h-7 w-3.5" style={{ background: c }} />)}</span>
                {p.ar}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <ColorField label="اللون الأساسي (الهيدر والزراير)" value={t.primary} onChange={(v) => set('primary', v)} />
          <ColorField label="اللون المميز (المكافآت والتمييز)" value={t.accent} onChange={(v) => set('accent', v)} />
          <ColorField label="خلفية الصفحة" value={t.canvas} onChange={(v) => set('canvas', v)} />
          <ColorField label="خلفية الكروت" value={t.surface} onChange={(v) => set('surface', v)} />
          <ColorField label="لون الكلام" value={t.ink} onChange={(v) => set('ink', v)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">خط العناوين
            <Select className="mt-1 w-full" value={t.headFont} onChange={(e) => set('headFont', e.target.value as FontKey)}>{(Object.keys(FONTS) as FontKey[]).map((k) => <option key={k} value={k}>{FONTS[k].ar}</option>)}</Select>
          </label>
          <label className="text-sm font-semibold">خط الكلام
            <Select className="mt-1 w-full" value={t.bodyFont} onChange={(e) => set('bodyFont', e.target.value as FontKey)}>{(Object.keys(FONTS) as FontKey[]).map((k) => <option key={k} value={k}>{FONTS[k].ar}</option>)}</Select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">الزوايا:</span>
          {(Object.keys(RADII) as RadiusKey[]).map((k) => (
            <button key={k} type="button" onClick={() => set('radius', k)} className={cx('border px-3 py-1', t.radius === k ? 'border-teal bg-teal-soft text-teal' : 'border-line')} style={{ borderRadius: RADII[k].px / 2 }}>{RADII[k].ar}</button>
          ))}
        </div>
        <Checkbox checked={t.solidHeader} onChange={(v) => set('solidHeader', v)} label="الشريط اللي فوق ملوّن باللون الأساسي" />
        {warn.length > 0 && <Alert tone="warn">{warn.map((w) => <p key={w}>{w}</p>)}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button loading={saving} disabled={!changed && !!onReset} onClick={() => onSave(t)}><Save className="size-4" />احفظ وطبّق</Button>
          {changed && <Button variant="secondary" onClick={() => setT(initial)}>رجّع زي ما كان</Button>}
          {onReset && <Button variant="ghost" loading={saving} onClick={onReset}><RotateCcw className="size-4" />{resetLabel ?? 'رجّع للأساسي'}</Button>}
        </div>
      </div>
      <div className="lg:sticky lg:top-4 lg:self-start">
        <p className="mb-2 text-sm font-bold text-muted">معاينة</p>
        <ThemePreview t={t} />
        <p className="mt-2 text-xs text-muted">الوضع الليلي بياخد نفس الألوان بدرجة أفتح أوتوماتيك.</p>
      </div>
    </div>
  );
}

export function ThemePage() {
  const { cfg } = usePlatformConfig();
  const { save, busy } = useSaveConfig();
  const current = useMemo(() => cleanTheme(cfg.theme) ?? DEFAULT_THEME, [cfg.theme]);
  return (
    <>
      <Title title="الثيم والشكل" sub="ألوان وخطوط الموقع لكل المطاعم وصفحات الدخول والتسجيل" />
      <Card className="mb-4">
        <ul className="list-disc space-y-1 ps-5 text-sm text-muted">
          <li>بيتطبق علطول على كل المطاعم وصفحة التعريف وصفحة الدخول، من غير ما حد يعمل ريفريش.</li>
          <li>صاحب السعادة ليه شكله الخاص. لو عاوز تغيّره، غيّره من صفحة المطعم نفسه ← «الشكل والمميزات».</li>
          <li>أي مطعم تقدر تديله ثيم خاص بيه من صفحته، والثيم الخاص بيكسب على الثيم العام.</li>
          <li>الموظف اللي اختار لنفسه شكل تاني من زرار الألوان (تركيز / هادي / حماسي / بسيط) بيفضل على اختياره.</li>
        </ul>
        {cfg.theme ? <Badge tone="teal" className="mt-3">في ثيم متطبّق دلوقتي</Badge> : <Badge className="mt-3">الشكل الأساسي (مفيش تعديل)</Badge>}
      </Card>
      <Card>
        <ThemeEditor initial={current} saving={busy === 'theme'} onSave={(t) => save('theme', t, 'الثيم اتطبق على الموقع')} onReset={cfg.theme ? () => save('theme', null, 'الموقع رجع لشكله الأساسي') : undefined} />
      </Card>
    </>
  );
}

/* ───────────────────────── features ───────────────────────── */

export function FeaturesPage({ restaurants }: { restaurants: RestaurantLite[] }) {
  const { cfg } = usePlatformConfig();
  const { save, busy } = useSaveConfig();
  const g = cfg.features ?? {};
  const toggle = (k: FeatureKey, on: boolean) => save('features', { ...g, [k]: on }, on ? 'الميزة اتفتحت عند الكل' : 'الميزة اتقفلت عند الكل');
  return (
    <>
      <Title title="المميزات" sub="افتح أو اقفل أي ميزة عند كل المطاعم مرة واحدة" />
      <Alert tone="info" title="عشان تنزّل ميزة على مراحل">اقفلها هنا عند الكل، وبعدين افتحها لمطعم معين من صفحته ← «الشكل والمميزات». ولما تعلن عنها افتحها هنا للكل.</Alert>
      <Card className="mt-4">
        <ul className="divide-y divide-line">
          {FEATURES.map((f) => {
            const on = featureOn(f.key, g, null);
            const openFor = restaurants.filter((r) => r.featureOverrides?.[f.key] === true);
            const closedFor = restaurants.filter((r) => r.featureOverrides?.[f.key] === false);
            return (
              <li key={f.key} className="flex flex-wrap items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{f.ar} {on ? <Badge tone="ok">شغالة</Badge> : <Badge tone="crimson">مقفولة</Badge>}</p>
                  <p className="text-xs text-muted">{f.desc}</p>
                  {(openFor.length > 0 || closedFor.length > 0) && (
                    <p className="mt-1 text-xs">
                      {openFor.length > 0 && <span className="text-ok">مفتوحة خصوصي لـ: {openFor.map((r) => <Link key={r.id} className="underline" to={`/admin/restaurants/${r.id}`}>{r.name}</Link>).reduce<ReactNode[]>((a, x, i) => (i ? [...a, '، ', x] : [x]), [])} </span>}
                      {closedFor.length > 0 && <span className="text-crimson">مقفولة خصوصي عند: {closedFor.map((r) => <Link key={r.id} className="underline" to={`/admin/restaurants/${r.id}`}>{r.name}</Link>).reduce<ReactNode[]>((a, x, i) => (i ? [...a, '، ', x] : [x]), [])}</span>}
                    </p>
                  )}
                </div>
                <Button size="sm" variant={on ? 'secondary' : 'primary'} loading={busy === 'features'} onClick={() => toggle(f.key, !on)}>{on ? 'اقفلها عند الكل' : 'افتحها للكل'}</Button>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">الصفحات الأساسية (الرئيسية، التدريب اليومي، المنيو، الحضور، الموظفين، الـ KPI، الإعدادات) مبتتقفلش عشان الموقع يفضل شغال.</p>
      </Card>
    </>
  );
}

/* ───────────────────────── announcement ───────────────────────── */

const TONES: { id: Announcement['tone']; ar: string; cls: string }[] = [
  { id: 'info', ar: 'معلومة', cls: 'border-teal/40 bg-teal-soft text-teal' },
  { id: 'ok', ar: 'خبر حلو', cls: 'border-ok/40 bg-teal-soft text-ok' },
  { id: 'warn', ar: 'تنبيه', cls: 'border-gold/50 bg-gold-soft text-gold' },
];

export function AnnouncementsPage({ restaurants }: { restaurants: RestaurantLite[] }) {
  const { cfg } = usePlatformConfig();
  const { save, busy } = useSaveConfig();
  const cur = cfg.announcement ?? null;
  const [text, setText] = useState('');
  const [tone, setTone] = useState<Announcement['tone']>('info');
  const [audience, setAudience] = useState<Announcement['audience']>('managers');
  const [link, setLink] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [until, setUntil] = useState('');
  const [all, setAll] = useState(true);
  const [rids, setRids] = useState<string[]>([]);
  const expired = !!cur?.untilMs && cur.untilMs < Date.now();
  const publish = async () => {
    const untilMs = until ? new Date(`${until}T23:59:59`).getTime() : null;
    if (await save('announcement', { text, tone, audience, link: link || null, linkLabel: linkLabel || null, untilMs, rids: all ? [] : rids }, 'الإعلان نزل')) { setText(''); setLink(''); setLinkLabel(''); setUntil(''); }
  };
  const t = TONES.find((x) => x.id === tone)!;
  return (
    <>
      <Title title="الإعلانات" sub="رسالة تظهر فوق في الموقع — ميزة جديدة، صيانة، عرض، أي حاجة" />
      {cur && (
        <Card title="الإعلان الحالي" className="mb-4" actions={<Button size="sm" variant="secondary" loading={busy === 'announcement'} onClick={() => save('announcement', null, 'الإعلان اتشال')}><X className="size-4" />شيله</Button>}>
          <p className="font-semibold">{cur.text}</p>
          <p className="mt-1 text-xs text-muted">
            {cur.audience === 'everyone' ? 'لكل الناس' : 'للمديرين بس'} · {cur.rids?.length ? `${cur.rids.length} مطعم` : 'كل المطاعم'}
            {cur.untilMs ? ` · لحد ${new Date(cur.untilMs).toLocaleDateString('ar-EG')}` : ' · لحد ما تشيله'}
            {expired && <b className="text-crimson"> · انتهى</b>}
          </p>
        </Card>
      )}
      <Card title={cur ? 'إعلان جديد (هيحل مكان الحالي)' : 'إعلان جديد'}>
        <div className="space-y-3">
          <Textarea rows={3} maxLength={400} placeholder="مثلًا: 🎉 نزلت ميزة ورق القبض الجديد — اطبع مرتبات الشهر من صفحة المرتبات." value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap gap-2 text-sm">
            {TONES.map((x) => <button key={x.id} type="button" onClick={() => setTone(x.id)} className={cx('rounded-lg border px-3 py-1', tone === x.id ? 'border-teal bg-teal-soft font-bold text-teal' : 'border-line')}>{x.ar}</button>)}
            <span className="mx-1 text-line">|</span>
            <button type="button" onClick={() => setAudience('managers')} className={cx('rounded-lg border px-3 py-1', audience === 'managers' ? 'border-teal bg-teal-soft font-bold text-teal' : 'border-line')}>المديرين بس</button>
            <button type="button" onClick={() => setAudience('everyone')} className={cx('rounded-lg border px-3 py-1', audience === 'everyone' ? 'border-teal bg-teal-soft font-bold text-teal' : 'border-line')}>كل الناس</button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input dir="ltr" placeholder="لينك (اختياري): /payroll أو https://…" value={link} onChange={(e) => setLink(e.target.value)} />
            <Input placeholder="كلمة اللينك (مثلًا: جربها)" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} disabled={!link} />
            <label className="flex items-center gap-2 text-sm"><span className="shrink-0">لحد يوم</span><Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label>
          </div>
          <div className="rounded-xl border border-line p-3">
            <Checkbox checked={all} onChange={setAll} label="كل المطاعم" />
            {!all && (
              <div className="mt-2 grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
                {restaurants.map((r) => <Checkbox key={r.id} checked={rids.includes(r.id)} onChange={(v) => setRids((x) => (v ? [...x, r.id] : x.filter((y) => y !== r.id)))} label={r.name} />)}
              </div>
            )}
          </div>
          {text.trim() && (
            <div>
              <p className="mb-1 text-xs font-bold text-muted">هيظهر كده:</p>
              <div className={cx('flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm', t.cls)}><Megaphone className="mt-0.5 size-4 shrink-0" /><p className="font-semibold text-ink">{text}{link && <span className="ms-2 font-bold underline">{linkLabel || 'افتح'}</span>}</p></div>
            </div>
          )}
          <Button loading={busy === 'announcement'} disabled={!text.trim() || (!all && !rids.length)} onClick={publish}><Megaphone className="size-4" />انشر الإعلان</Button>
          <p className="text-xs text-muted">كل واحد يقدر يقفل الإعلان عنده، ولما تنشر إعلان جديد بيظهرله تاني.</p>
        </div>
      </Card>
    </>
  );
}

/* ───────────────────────── prices + texts ───────────────────────── */

function PlansCard() {
  const { cfg } = usePlatformConfig();
  const { save, busy } = useSaveConfig();
  const base = basePlans();
  const init = () => ({
    starter: { nameAr: PLANS.starter.nameAr, priceEgp: String(PLANS.starter.priceEgp), maxEmployees: String(PLANS.starter.maxEmployees), featuresAr: PLANS.starter.featuresAr.join('\n') },
    pro: { nameAr: PLANS.pro.nameAr, priceEgp: String(PLANS.pro.priceEgp), maxEmployees: String(PLANS.pro.maxEmployees), featuresAr: PLANS.pro.featuresAr.join('\n') },
    extra: String(EXTRA_BRANCH_EGP),
  });
  const [f, setF] = useState(init);
  useEffect(() => setF(init()), [cfg.plans]); // eslint-disable-line react-hooks/exhaustive-deps
  const upd = (k: 'starter' | 'pro', field: string, v: string) => setF((x) => ({ ...x, [k]: { ...x[k], [field]: v } }));
  const submit = () => save('plans', {
    starter: { ...f.starter, priceEgp: Number(f.starter.priceEgp), maxEmployees: Number(f.starter.maxEmployees), featuresAr: f.starter.featuresAr.split('\n') },
    pro: { ...f.pro, priceEgp: Number(f.pro.priceEgp), maxEmployees: Number(f.pro.maxEmployees), featuresAr: f.pro.featuresAr.split('\n') },
    extraBranchEgp: Number(f.extra),
  }, 'الأسعار اتحدثت في كل الموقع');
  return (
    <Card title="الباقات والأسعار" subtitle="بتظهر في صفحة التعريف وصفحة الاشتراك والسياسات">
      <div className="grid gap-4 md:grid-cols-2">
        {(['starter', 'pro'] as const).map((k) => (
          <div key={k} className="space-y-2 rounded-xl border border-line p-3">
            <Input value={f[k].nameAr} onChange={(e) => upd(k, 'nameAr', e.target.value)} placeholder={base.plans[k].nameAr} className="font-bold" />
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label>السعر في الشهر (جنيه)<Input type="number" min={0} value={f[k].priceEgp} onChange={(e) => upd(k, 'priceEgp', e.target.value)} /></label>
              <label>أقصى عدد موظفين<Input type="number" min={1} value={f[k].maxEmployees} onChange={(e) => upd(k, 'maxEmployees', e.target.value)} /></label>
            </div>
            <label className="block text-xs">المميزات (كل سطر ميزة)<Textarea rows={4} value={f[k].featuresAr} onChange={(e) => upd(k, 'featuresAr', e.target.value)} /></label>
            <p className="text-[11px] text-muted">الأصلي: {base.plans[k].nameAr} · {fmtEgp(base.plans[k].priceEgp)}</p>
          </div>
        ))}
      </div>
      <label className="my-3 flex items-center gap-2 text-sm"><span className="shrink-0">سعر الفرع الزيادة في الشهر</span><span className="w-32"><Input type="number" min={0} value={f.extra} onChange={(e) => setF((x) => ({ ...x, extra: e.target.value }))} /></span>جنيه</label>
      <Alert tone="info">السعر الجديد بيسري على أي اشتراك جديد. اللي مشترك دلوقتي على PayPal بيفضل يدفع سعره القديم لحد ما يغيّر باقته.</Alert>
      <div className="mt-3 flex gap-2">
        <Button loading={busy === 'plans'} onClick={submit}><Save className="size-4" />احفظ الأسعار</Button>
        {cfg.plans && <Button variant="ghost" loading={busy === 'plans'} onClick={() => save('plans', null, 'الأسعار رجعت للأصلية')}><RotateCcw className="size-4" />رجّع الأسعار الأصلية</Button>}
      </div>
    </Card>
  );
}

function SupportTextsCard() {
  const { cfg } = usePlatformConfig();
  const { save, busy } = useSaveConfig();
  const [email, setEmail] = useState(SUPPORT.email);
  const [phone, setPhone] = useState(SUPPORT.phone);
  const L = cfg.landing ?? {};
  const [hero, setHero] = useState({ heroTitle: L.heroTitle ?? '', heroSub: L.heroSub ?? '', cta: L.cta ?? '' });
  useEffect(() => { setEmail(SUPPORT.email); setPhone(SUPPORT.phone); }, [cfg.support]);
  useEffect(() => setHero({ heroTitle: cfg.landing?.heroTitle ?? '', heroSub: cfg.landing?.heroSub ?? '', cta: cfg.landing?.cta ?? '' }), [cfg.landing]);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="بيانات الدعم الفني" subtitle="بتظهر في صفحة الدخول وجوه الموقع والسياسات، والمساعد الذكي بيديها للمديرين">
        <div className="space-y-2">
          <label className="block text-sm">الإيميل<Input dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="block text-sm">الموبايل / واتساب<Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <div className="flex gap-2">
            <Button size="sm" loading={busy === 'support'} onClick={() => save('support', { email, phone }, 'بيانات الدعم اتحدثت')}><Save className="size-4" />احفظ</Button>
            {cfg.support && <Button size="sm" variant="ghost" loading={busy === 'support'} onClick={() => save('support', null, 'رجعت للبيانات الأصلية')}>رجّع الأصلي</Button>}
          </div>
        </div>
      </Card>
      <Card title="صفحة التعريف (للمطاعم الجديدة)" subtitle="الكلام الكبير اللي في أول الصفحة. سيبه فاضي = الكلام الأصلي">
        <div className="space-y-2">
          <Input placeholder="العنوان: فريق مطعمك متدرب كل يوم، من غير مجهود منك" value={hero.heroTitle} onChange={(e) => setHero((x) => ({ ...x, heroTitle: e.target.value }))} />
          <Textarea rows={3} placeholder="الوصف تحت العنوان" value={hero.heroSub} onChange={(e) => setHero((x) => ({ ...x, heroSub: e.target.value }))} />
          <Input placeholder="كلمة الزرار: ابدأ تجربة 14 يوم مجانًا" value={hero.cta} onChange={(e) => setHero((x) => ({ ...x, cta: e.target.value }))} />
          <div className="flex gap-2">
            <Button size="sm" loading={busy === 'landing'} onClick={() => save('landing', hero, 'صفحة التعريف اتحدثت')}><Save className="size-4" />احفظ</Button>
            <a href="/about" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-teal underline"><Eye className="size-4" />شوف الصفحة</a>
          </div>
        </div>
      </Card>
    </div>
  );
}

function PoliciesCard() {
  const { cfg } = usePlatformConfig();
  const { save, busy } = useSaveConfig();
  const init = (): { title: string; text: string }[] => (cfg.policies?.length ? cfg.policies : defaultPolicies()).map((x: PolicySection) => ({ title: x.title, text: x.items.join('\n') }));
  const [secs, setSecs] = useState(init);
  useEffect(() => setSecs(init()), [cfg.policies]); // eslint-disable-line react-hooks/exhaustive-deps
  const upd = (i: number, k: 'title' | 'text', v: string) => setSecs((x) => x.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  return (
    <Card title="السياسات والشروط" subtitle={cfg.policies?.length ? 'إنت معدّلها — دي اللي ظاهرة في صفحة السياسات' : 'دي السياسات الأصلية — عدّل فيها واحفظ'} actions={<a href="/policies" target="_blank" rel="noreferrer" className="text-sm text-teal underline">شوف الصفحة</a>}>
      <div className="space-y-3">
        {secs.map((s, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-line p-3">
            <div className="flex gap-2">
              <Input className="font-bold" value={s.title} onChange={(e) => upd(i, 'title', e.target.value)} placeholder="عنوان القسم" />
              <Button size="sm" variant="ghost" onClick={() => setSecs((x) => x.filter((_, j) => j !== i))} aria-label="امسح القسم"><Trash2 className="size-4 text-crimson" /></Button>
            </div>
            <Textarea rows={Math.min(10, Math.max(3, s.text.split('\n').length + 1))} value={s.text} onChange={(e) => upd(i, 'text', e.target.value)} placeholder="كل سطر = نقطة" />
          </div>
        ))}
        <Button size="sm" variant="secondary" onClick={() => setSecs((x) => [...x, { title: '', text: '' }])}><Plus className="size-4" />قسم جديد</Button>
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <Button loading={busy === 'policies'} onClick={() => save('policies', secs.map((s) => ({ title: s.title, items: s.text.split('\n') })), 'السياسات اتحدثت')}><Save className="size-4" />احفظ السياسات</Button>
          {cfg.policies?.length ? <Button variant="ghost" loading={busy === 'policies'} onClick={() => save('policies', null, 'رجعت للسياسات الأصلية')}><RotateCcw className="size-4" />رجّع الأصلية</Button> : null}
        </div>
        <p className="text-xs text-muted">لو غيرت حاجة مهمة في السياسات، انزل إعلان للمديرين يعرفهم.</p>
      </div>
    </Card>
  );
}

export function ContentPage() {
  return (
    <>
      <Title title="الأسعار والنصوص" sub="الباقات، بيانات الدعم، صفحة التعريف، والسياسات" />
      <div className="space-y-4">
        <PlansCard />
        <SupportTextsCard />
        <PoliciesCard />
      </div>
    </>
  );
}

/* ───────────────────────── one restaurant ───────────────────────── */

/** On a restaurant's page: its own theme and feature switches, and a read-only look inside. */
export function RestaurantControls({ rid, name, isSaada, theme, features, onChanged }: { rid: string; name: string; isSaada: boolean; theme: unknown; features: Record<string, boolean>; onChanged: () => void }) {
  const { cfg } = usePlatformConfig();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState<Record<string, boolean>>(features);
  const [editTheme, setEditTheme] = useState(false);
  const [peek, setPeek] = useState(false);
  useEffect(() => setF(features), [features]);
  const own = cleanTheme(theme);
  const startTheme = useMemo(() => own ?? (isSaada ? THEME_PRESETS.find((p) => p.id === 'emerald')!.theme : cleanTheme(cfg.theme) ?? DEFAULT_THEME), [own && JSON.stringify(own), isSaada, cfg.theme]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async (p: Record<string, unknown>, ok: string) => {
    setBusy(true);
    try { await call('platformAction', { action: 'restaurantConfig', rid, ...p }); toast('ok', ok); onChanged(); return true; }
    catch (e) { toast('error', errorMessage(e)); return false; }
    finally { setBusy(false); }
  };
  const globalOn = (k: FeatureKey) => featureOn(k, cfg.features, null);
  const changed = JSON.stringify(f) !== JSON.stringify(features);
  return (
    <>
      <Card title="الشكل والمميزات للمطعم ده" subtitle="بتكسب على إعدادات المنصة العامة" className="mt-4" actions={<Button size="sm" variant="secondary" onClick={() => setPeek((x) => !x)}><Eye className="size-4" />{peek ? 'اقفل' : 'شوف المطعم من جوه'}</Button>}>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <p className="mb-2 font-bold">المميزات</p>
            <ul className="divide-y divide-line text-sm">
              {FEATURES.map((x) => {
                const v = f[x.key];
                const val = v === true ? 'on' : v === false ? 'off' : 'auto';
                return (
                  <li key={x.key} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="min-w-0">{x.ar}{val !== 'auto' && <Badge tone={v ? 'ok' : 'crimson'} className="ms-1">خاص</Badge>}</span>
                    <Select className="h-8 w-44 text-xs" value={val} onChange={(e) => setF((o) => { const n = { ...o }; if (e.target.value === 'auto') delete n[x.key]; else n[x.key] = e.target.value === 'on'; return n; })}>
                      <option value="auto">زي المنصة ({globalOn(x.key) ? 'شغالة' : 'مقفولة'})</option>
                      <option value="on">مفتوحة للمطعم ده</option>
                      <option value="off">مقفولة عند المطعم ده</option>
                    </Select>
                  </li>
                );
              })}
            </ul>
            <Button size="sm" className="mt-2" loading={busy} disabled={!changed} onClick={() => send({ features: f }, 'مميزات المطعم اتحدثت')}><Save className="size-4" />احفظ المميزات</Button>
          </div>
          <div>
            <p className="mb-2 font-bold">الشكل</p>
            <p className="text-sm text-muted">{own ? 'المطعم ده ليه ثيم خاص.' : isSaada ? 'شكل صاحب السعادة الخاص (زمردي وذهبي).' : cfg.theme ? 'بياخد ثيم المنصة العام.' : 'الشكل الأساسي.'}</p>
            <div className="mt-2 max-w-sm"><ThemePreview t={own ?? startTheme} /></div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setEditTheme((x) => !x)}><Palette className="size-4" />{editTheme ? 'اقفل' : own ? 'عدّل الثيم' : 'اعمل ثيم خاص'}</Button>
              {own && <Button size="sm" variant="ghost" loading={busy} onClick={() => send({ theme: null }, 'رجع للشكل العادي')}><RotateCcw className="size-4" />شيل الثيم الخاص</Button>}
            </div>
          </div>
        </div>
        {editTheme && (
          <div className="mt-4 border-t border-line pt-4">
            <ThemeEditor initial={startTheme} saving={busy} onSave={async (t) => { if (await send({ theme: t }, `الثيم اتطبق على ${name}`)) setEditTheme(false); }} />
          </div>
        )}
      </Card>
      {peek && <PeekPanel rid={rid} />}
    </>
  );
}

type Peek = {
  month: string;
  employees: { id: string; name: string; code: string; position: string; role: string; status: string; hasAccount: boolean; shift: string | null; section: string | null; kpi: number | null }[];
  activity: { action: string; by: string | null; role: string | null; target: string | null; targetName: string | null; atMs: number | null }[];
  attendance: { date: string; rows: number; counts: Record<string, number>; uploadedBy: string | null; atMs: number | null }[];
  requests: { type: string; status: string; from: string; date: string | null; atMs: number | null }[];
  payItems: Record<string, { count: number; amount: number }>;
  lastRatingDate: string | null;
};
const STATUS_AR: Record<string, string> = { active: 'شغال', unlinked: 'من غير حساب', suspended: 'موقوف', pending: 'مستني', approved: 'اتوافق', rejected: 'اترفض', cancelled: 'اتلغى', waiting_peer: 'مستني الزميل' };
const TYPE_AR: Record<string, string> = { leave: 'أجازة', swap: 'تبديل وردية', off: 'أجازة' };
const when = (ms: number | null) => (ms ? new Date(ms).toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');

/** Read-only: what's going on inside a restaurant, without signing in as anyone. */
export function PeekPanel({ rid }: { rid: string }) {
  const [d, setD] = useState<Peek | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<'team' | 'activity' | 'attendance' | 'requests' | 'pay'>('team');
  const [q, setQ] = useState('');
  useEffect(() => { call<Peek>('platformPeek', { rid }).then(setD, (e) => setErr(errorMessage(e))); }, [rid]);
  if (err) return <Alert tone="error">{err}</Alert>;
  if (!d) return <Card className="mt-4"><Spinner label="بنجيب بيانات المطعم…" /></Card>;
  const list = d.employees.filter((e) => !q.trim() || e.name.includes(q.trim()) || e.code.includes(q.trim()));
  return (
    <Card title="المطعم من جوه (قراية بس)" subtitle="مفيش أي حاجة هنا بتغيّر بيانات المطعم. الدخول ده بيتسجل في سجل العمليات." className="mt-4">
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'team', label: 'الفريق', count: d.employees.length },
        { id: 'activity', label: 'آخر النشاط', count: d.activity.length },
        { id: 'attendance', label: 'الحضور', count: d.attendance.length },
        { id: 'requests', label: 'الطلبات', count: d.requests.length },
        { id: 'pay', label: 'المرتبات' },
      ]} />
      <div className="mt-3">
        {tab === 'team' && (
          <>
            <Input placeholder="دوّر بالاسم أو الكود" value={q} onChange={(e) => setQ(e.target.value)} className="mb-2 max-w-xs" />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-start text-xs text-muted"><th className="p-2 text-start">الاسم</th><th className="p-2 text-start">الكود</th><th className="p-2 text-start">الوظيفة</th><th className="p-2 text-start">الصلاحية</th><th className="p-2 text-start">الحالة</th><th className="p-2 text-start">KPI {d.month}</th></tr></thead>
                <tbody>
                  {list.map((e) => (
                    <tr key={e.id} className="border-t border-line">
                      <td className="p-2 font-semibold">{e.name}{e.section ? <Badge className="ms-1">مدير قسم</Badge> : null}</td>
                      <td className="p-2" dir="ltr">{e.code || '—'}</td>
                      <td className="p-2">{positionById(e.position)?.titleAr ?? e.position}</td>
                      <td className="p-2">{roleLabel(e.role as AccessRole)}</td>
                      <td className="p-2">{STATUS_AR[e.status] ?? e.status}{e.hasAccount ? ' ✔' : ''}</td>
                      <td className="p-2 num">{e.kpi ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {tab === 'activity' && (d.activity.length ? (
          <ul className="divide-y divide-line text-sm">
            {d.activity.map((a, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span><b dir="ltr" className="text-xs">{a.action}</b>{a.targetName ? ` — ${a.targetName}` : ''}<span className="text-xs text-muted"> · {a.by ?? '—'}{a.role ? ` (${roleLabel(a.role as AccessRole) || a.role})` : ''}</span></span><span className="text-xs text-muted">{when(a.atMs)}</span></li>)}
          </ul>
        ) : <p className="py-4 text-center text-sm text-muted">مفيش نشاط متسجل.</p>)}
        {tab === 'attendance' && (d.attendance.length ? (
          <ul className="divide-y divide-line text-sm">
            {d.attendance.map((a) => <li key={a.date} className="py-2"><b>{a.date}</b> · {a.rows} سطر · رفعه {a.uploadedBy ?? '—'} <span className="text-xs text-muted">({when(a.atMs)})</span><p className="text-xs text-muted">{Object.entries(a.counts).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p></li>)}
          </ul>
        ) : <p className="py-4 text-center text-sm text-muted">مفيش ملفات حضور اترفعت.</p>)}
        {tab === 'requests' && (d.requests.length ? (
          <ul className="divide-y divide-line text-sm">
            {d.requests.map((r, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span><b>{TYPE_AR[r.type] ?? r.type}</b> — {r.from}{r.date ? ` · ${r.date}` : ''}</span><Badge tone={r.status === 'approved' ? 'ok' : r.status === 'rejected' ? 'crimson' : 'gold'}>{STATUS_AR[r.status] ?? r.status}</Badge></li>)}
          </ul>
        ) : <p className="py-4 text-center text-sm text-muted">مفيش طلبات.</p>)}
        {tab === 'pay' && (
          <div className="text-sm">
            <p className="mb-2 text-muted">بنود شهر {d.month}:</p>
            {Object.keys(d.payItems).length ? (
              <ul className="grid gap-2 sm:grid-cols-3">
                {Object.entries(d.payItems).map(([k, v]) => <li key={k} className="rounded-xl border border-line p-3"><p className="font-bold">{ADJ_KINDS[k as keyof typeof ADJ_KINDS]?.ar ?? k}</p><p className="num">{v.count} بند · {fmtEgp(v.amount)}</p></li>)}
              </ul>
            ) : <p className="text-muted">مفيش مكافآت ولا خصومات ولا سلف متسجلة الشهر ده.</p>}
            {d.lastRatingDate && <p className="mt-3 text-xs text-muted">آخر تقييم يومي: {d.lastRatingDate}</p>}
          </div>
        )}
      </div>
    </Card>
  );
}

