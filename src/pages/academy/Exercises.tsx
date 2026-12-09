import { useMemo, useState, type ReactNode } from 'react';
import { ArrowUp, ArrowDown, CheckCircle2 } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Badge, Button, Checkbox, cx } from '@/components/ui';
import { SERVICE_STEPS, RED_FLAGS, GUEST_SCENARIOS, GUEST_PERSONALITIES, HACCP_HAZARDS, EQUIPMENT_CHECKLIST, type ExerciseId } from '@shared/academy';
import { shuffle } from '@shared/exam';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { XP_RULES } from '@shared/gamification';
import { localDate } from '@shared/dates';

function useFinish(id: ExerciseId) {
  const { progress, update } = useProgress();
  const { play } = usePrefs();
  const prev = progress.exercisesDone?.[id];
  return {
    prev,
    finish: async (score: number) => {
      play(score >= 0.7 ? 'done' : 'bad');
      await update((p) => ({ exercisesDone: { ...p.exercisesDone, [id]: { at: localDate(), score: Math.round(score * 100) } } }), prev ? 0 : XP_RULES.exerciseCompleted);
    },
  };
}

function Shell({ title, children, prev }: { title: string; children: ReactNode; prev?: { score?: number } }) {
  return (
    <div className="rounded-2xl border-2 border-teal/30 bg-teal-soft/30 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-teal">🧩 تمرين تفاعلي: {title}</p>
        {prev && <Badge tone="ok"><CheckCircle2 className="size-3" />آخر نتيجة <span className="num">{prev.score ?? 0}%</span></Badge>}
      </div>
      {children}
    </div>
  );
}

function Reorder({ items, correct, onDone }: { items: string[]; correct: string[]; onDone: (score: number) => void }) {
  const [order, setOrder] = useState(items);
  const [checked, setChecked] = useState(false);
  const move = (i: number, d: -1 | 1) => setOrder((o) => { const x = [...o]; const j = i + d; if (j < 0 || j >= x.length) return o; [x[i], x[j]] = [x[j], x[i]]; return x; });
  const score = order.filter((s, i) => s === correct[i]).length / correct.length;
  return (
    <div>
      <ol className="space-y-1">
        {order.map((s, i) => (
          <li key={s} className={cx('flex items-center gap-2 rounded-lg border bg-surface px-2 py-1.5 text-sm', checked ? (s === correct[i] ? 'border-ok' : 'border-crimson') : 'border-line')}>
            <span className="num w-6 text-muted">{i + 1}</span><span className="flex-1">{s}</span>
            <button className="rounded p-1 hover:bg-surface-2" onClick={() => move(i, -1)} aria-label="لأعلى"><ArrowUp className="size-4" /></button>
            <button className="rounded p-1 hover:bg-surface-2" onClick={() => move(i, 1)} aria-label="لأسفل"><ArrowDown className="size-4" /></button>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center gap-3">
        <Button size="sm" onClick={() => { setChecked(true); onDone(score); }}>تحقق</Button>
        {checked && <span className="text-sm font-semibold">النتيجة: <span className="num">{Math.round(score * 100)}%</span> {score < 1 && '— الأماكن الحمراء تحتاج تعديل'}</span>}
      </div>
      {checked && score < 1 && <p className="mt-2 text-xs text-muted">الترتيب الصحيح: {correct.join(' ← ')}</p>}
    </div>
  );
}

function Seating() {
  const { prev, finish } = useFinish('seating_priority');
  const correct = ['ضيف الشرف', 'سيدة (65 سنة)', 'سيدة (30 سنة)', 'رجل (70 سنة)', 'رجل (35 سنة)', 'المضيف صاحب الدعوة'];
  const items = useMemo(() => shuffle(correct, Math.random), []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Shell title="رتّب أولوية التقديم على الطاولة (حسب المعيار الشائع)" prev={prev}><Reorder items={items} correct={correct} onDone={finish} /></Shell>;
}

function StepsOrder() {
  const { prev, finish } = useFinish('service_steps_order');
  const correct = SERVICE_STEPS.map((s) => s.title);
  const items = useMemo(() => shuffle(correct, Math.random), []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Shell title="رتّب الخطوات الخمس عشرة للخدمة" prev={prev}><Reorder items={items} correct={correct} onDone={finish} /></Shell>;
}

function RedFlags() {
  const { prev, finish } = useFinish('red_flags');
  const neutral = ['الضيف يشكر الويتر ويبتسم', 'الضيف يطلب حلوًا إضافيًا', 'الضيف يسأل عن اسم الطبق ليطلبه مرة أخرى', 'الضيف يمدح العرض الفني'];
  const items = useMemo(() => shuffle([...shuffle(RED_FLAGS, Math.random).slice(0, 6).map((t) => ({ t, flag: true })), ...neutral.map((t) => ({ t, flag: false }))], Math.random), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState(false);
  const score = items.filter((i) => sel.has(i.t) === i.flag).length / items.length;
  return (
    <Shell title="حدد علامات الإنذار (Red Flags)" prev={prev}>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((i) => (
          <label key={i.t} className={cx('flex items-center gap-2 rounded-lg border bg-surface p-2 text-sm', checked && (sel.has(i.t) === i.flag ? 'border-ok' : 'border-crimson'), !checked && 'border-line')}>
            <input type="checkbox" className="accent-[var(--teal)]" checked={sel.has(i.t)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(i.t); else s.delete(i.t); setSel(s); }} />{i.t}
          </label>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3"><Button size="sm" onClick={() => { setChecked(true); finish(score); }}>تحقق</Button>{checked && <span className="text-sm font-semibold num">{Math.round(score * 100)}%</span>}</div>
    </Shell>
  );
}

function Scenarios() {
  const { prev, finish } = useFinish('guest_scenarios');
  const [ans, setAns] = useState<Record<string, number>>({});
  const all = Object.keys(ans).length === GUEST_SCENARIOS.length;
  const score = GUEST_SCENARIOS.filter((s) => s.options[ans[s.id]]?.best).length / GUEST_SCENARIOS.length;
  return (
    <Shell title="ثلاثة مواقف مع الضيوف — اختر أفضل تصرف" prev={prev}>
      <div className="space-y-4">
        {GUEST_SCENARIOS.map((s, n) => (
          <div key={s.id} className="rounded-xl bg-surface p-3">
            <p className="font-bold">{n + 1}. {s.titleAr}</p>
            <p className="text-sm text-muted mb-2">{s.situationAr}</p>
            <div className="space-y-2">
              {s.options.map((o, i) => (
                <button key={i} disabled={ans[s.id] != null} onClick={() => setAns({ ...ans, [s.id]: i })}
                  className={cx('w-full rounded-lg border p-2 text-start text-sm', ans[s.id] != null && o.best ? 'border-ok bg-teal-soft' : ans[s.id] === i ? 'border-crimson bg-crimson-soft' : 'border-line hover:border-teal')}>
                  {o.ar}{ans[s.id] != null && (o.best || ans[s.id] === i) && <span className="block text-xs text-muted mt-1">{o.whyAr}</span>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {all && <Button size="sm" className="mt-3" onClick={() => finish(score)}>حفظ النتيجة (<span className="num">{Math.round(score * 100)}%</span>)</Button>}
    </Shell>
  );
}

function Personalities() {
  const { prev, finish } = useFinish('personalities_match');
  const approaches = useMemo(() => shuffle(GUEST_PERSONALITIES.map((p) => ({ id: p.id, text: p.approach[0] + '، ' + p.approach[1] })), Math.random), []);
  const [ans, setAns] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const score = GUEST_PERSONALITIES.filter((p) => ans[p.id] === p.id).length / GUEST_PERSONALITIES.length;
  return (
    <Shell title="طابق كل شخصية ضيف مع أسلوب التعامل المناسب" prev={prev}>
      <div className="space-y-2">
        {GUEST_PERSONALITIES.map((p) => (
          <div key={p.id} className={cx('grid gap-2 rounded-lg border bg-surface p-2 sm:grid-cols-[180px_1fr] items-center', checked ? (ans[p.id] === p.id ? 'border-ok' : 'border-crimson') : 'border-line')}>
            <span className="font-semibold text-sm">{p.title}</span>
            <select className="h-9 rounded-lg border border-line bg-surface px-2 text-sm" value={ans[p.id] ?? ''} onChange={(e) => setAns({ ...ans, [p.id]: e.target.value })}>
              <option value="">اختر الأسلوب…</option>{approaches.map((a) => <option key={a.id} value={a.id}>{a.text}</option>)}
            </select>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3"><Button size="sm" disabled={Object.keys(ans).length < GUEST_PERSONALITIES.length} onClick={() => { setChecked(true); finish(score); }}>تحقق</Button>{checked && <span className="text-sm font-semibold num">{Math.round(score * 100)}%</span>}</div>
    </Shell>
  );
}

function Upsell() {
  const { prev, finish } = useFinish('upsell_simulator');
  const p = (id: string) => MENU_ITEMS.find((i) => i.id === id)!;
  const cases = [
    { situation: `ضيف طلب "${p('single_espresso').nameAr}" (${p('single_espresso').price} ج.م).`, options: [
      { t: `"تحبها ${p('double_espresso').nameAr}؟" (${p('double_espresso').price} ج.م)`, best: true, why: 'ترقية صغيرة لنفس الاختيار (Upgrade).' },
      { t: '"عايز حاجة تانية؟"', best: false, why: 'سؤال مغلق يسهل رفضه.' },
      { t: 'ترشيح طبق رئيسي كبير', best: false, why: 'لا يناسب احتياج الضيف الحالي.' } ] },
    { situation: 'طاولة 4 أفراد انتهت من الشواية وتنتظر الفاتورة.', options: [
      { t: `"تحبوا تختموا بـ ${p('om_ali_classic').nameAr} ولا ${p('cheesecake').nameAr}؟"`, best: true, why: 'اختيار بين بديلين في لحظة مناسبة.' },
      { t: 'تقديم الفاتورة فورًا دون عرض شيء', best: false, why: 'فرصة بيع ضائعة إن لم يكن الضيف مستعجلًا.' },
      { t: '"عندنا حلويات كتير، شوفوا المنيو"', best: false, why: 'لا يساعد الضيف على القرار.' } ] },
    { situation: `ضيف طلب "${p('nutella_banana_feteer').nameAr}".`, options: [
      { t: `"تحب نضيف ${p('addon_sf_ishta').nameAr} عليها؟" (+${p('addon_sf_ishta').price} ج.م)`, best: true, why: 'إضافة مكملة من قائمة الإضافات الرسمية (Add-on).' },
      { t: 'اقتراح تغيير الطلب لفطيرة أغلى', best: false, why: 'يغيّر اختيار الضيف بدل تكميله.' },
      { t: 'عدم اقتراح شيء', best: false, why: 'لا يوجد ضغط في عرض إضافة مناسبة بلطف.' } ] },
  ];
  const opts = useMemo(() => cases.map((c) => shuffle(c.options, Math.random)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [ans, setAns] = useState<Record<number, number>>({});
  const score = cases.filter((_, i) => opts[i][ans[i]]?.best).length / cases.length;
  return (
    <Shell title="محاكي البيع الإضافي (أسعار من المنيو الرسمي)" prev={prev}>
      <div className="space-y-3">
        {cases.map((c, i) => (
          <div key={i} className="rounded-xl bg-surface p-3">
            <p className="font-semibold text-sm mb-2">{c.situation}</p>
            {opts[i].map((o, j) => (
              <button key={j} disabled={ans[i] != null} onClick={() => setAns({ ...ans, [i]: j })} className={cx('mb-1 w-full rounded-lg border p-2 text-start text-sm', ans[i] != null && o.best ? 'border-ok bg-teal-soft' : ans[i] === j ? 'border-crimson bg-crimson-soft' : 'border-line hover:border-teal')}>
                {o.t}{ans[i] != null && (o.best || ans[i] === j) && <span className="block text-xs text-muted">{o.why}</span>}
              </button>
            ))}
          </div>
        ))}
      </div>
      {Object.keys(ans).length === cases.length && <Button size="sm" className="mt-3" onClick={() => finish(score)}>حفظ النتيجة (<span className="num">{Math.round(score * 100)}%</span>)</Button>}
    </Shell>
  );
}

function Hazards() {
  const { prev, finish } = useFinish('haccp_hazards');
  const items = useMemo(() => shuffle(HACCP_HAZARDS, Math.random), []);
  const [ans, setAns] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const label = { physical: 'فيزيائي', chemical: 'كيميائي', biological: 'بيولوجي' } as const;
  const score = items.filter((h) => ans[h.item] === h.type).length / items.length;
  return (
    <Shell title="صنّف كل خطر: فيزيائي / كيميائي / بيولوجي" prev={prev}>
      <div className="space-y-2">
        {items.map((h) => (
          <div key={h.item} className={cx('flex flex-wrap items-center gap-2 rounded-lg border bg-surface p-2 text-sm', checked ? (ans[h.item] === h.type ? 'border-ok' : 'border-crimson') : 'border-line')}>
            <span className="flex-1 min-w-48">{h.item}</span>
            {(Object.keys(label) as (keyof typeof label)[]).map((t) => <button key={t} onClick={() => setAns({ ...ans, [h.item]: t })} className={cx('rounded-full border px-3 py-1 text-xs font-semibold', ans[h.item] === t ? 'border-teal bg-teal text-white dark:text-[#14171a]' : 'border-line')}>{label[t]}</button>)}
            {checked && ans[h.item] !== h.type && <span className="text-xs text-crimson">الصحيح: {label[h.type]}</span>}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3"><Button size="sm" disabled={Object.keys(ans).length < items.length} onClick={() => { setChecked(true); finish(score); }}>تحقق</Button>{checked && <span className="text-sm font-semibold num">{Math.round(score * 100)}%</span>}</div>
    </Shell>
  );
}

function Checklist() {
  const { prev, finish } = useFinish('equipment_checklist');
  const [sel, setSel] = useState<Set<number>>(new Set());
  return (
    <Shell title="قائمة أدوات الكابتن قبل الوردية" prev={prev}>
      <div className="grid gap-2 sm:grid-cols-2">{EQUIPMENT_CHECKLIST.map((e, i) => <Checkbox key={e} checked={sel.has(i)} onChange={(v) => { const s = new Set(sel); if (v) s.add(i); else s.delete(i); setSel(s); }} label={e} />)}</div>
      <Button size="sm" className="mt-3" disabled={sel.size < EQUIPMENT_CHECKLIST.length} onClick={() => finish(1)}>جاهز للوردية ✔</Button>
    </Shell>
  );
}

export function Exercise({ id }: { id: ExerciseId }) {
  switch (id) {
    case 'seating_priority': return <Seating />;
    case 'service_steps_order': return <StepsOrder />;
    case 'red_flags': return <RedFlags />;
    case 'guest_scenarios': return <Scenarios />;
    case 'personalities_match': return <Personalities />;
    case 'upsell_simulator': return <Upsell />;
    case 'haccp_hazards': return <Hazards />;
    case 'equipment_checklist': return <Checklist />;
  }
}
