import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Layers, RotateCcw, Shuffle } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { focusOf } from '@shared/positionFocus';
import { usePrefs } from '@/lib/prefs';
import { Button, Card, PageHeader, Select, Badge, Empty, cx, Progress } from '@/components/ui';
import { MENU_CATEGORIES, MENU_ITEMS, categoryById, type MenuItem } from '@shared/data/menu2026';
import { buildQueue, newCard, review, isWeak, type Grade } from '@shared/srs';
import { shuffle } from '@shared/exam';
import { XP_RULES } from '@shared/gamification';
import { localDate } from '@shared/dates';
import { mandatoryGuestQuestions } from '@shared/menuInsights';

type Level = 1 | 2 | 3;
type Mode = 'due' | 'weak' | 'random';

function ItemDetails({ item }: { item: MenuItem }) {
  const qs = mandatoryGuestQuestions(item);
  return (
    <div className="space-y-2 text-sm">
      <p className="text-2xl font-extrabold text-teal num">{item.price} ج.م</p>
      <p className="text-muted">{categoryById(item.categoryId)?.nameAr} · صفحة <span className="num">{item.page}</span>{item.serves === 2 && ' · يكفي فردين'}</p>
      {item.descAr && <p>{item.descAr}</p>}
      {item.components && <p className="text-muted">المكونات: {item.components.map((c) => c.ar).join('، ')}</p>}
      {qs.length > 0 && <ul className="list-disc ps-5 text-gold">{qs.map((q) => <li key={q}>{q}</li>)}</ul>}
    </div>
  );
}

export default function Flashcards() {
  const [params, setParams] = useSearchParams();
  const { employee } = useAuth();
  const focus = focusOf(employee?.positionId);
  const hasMine = !!focus.categories?.length;
  const category = params.get('category') ?? (hasMine ? 'mine' : 'all');
  const [level, setLevel] = useState<Level>(1);
  const [mode, setMode] = useState<Mode>('due');
  const { progress, update, loading } = useProgress();
  const { play } = usePrefs();
  const today = localDate();
  const pool = useMemo(() => MENU_ITEMS.filter((i) => !i.isAddon && (category === 'all' || (category === 'mine' ? !!focus.categories?.includes(i.categoryId) : i.categoryId === category))), [category, focus.categories]);
  const [queue, setQueue] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [session, setSession] = useState({ seen: 0, correct: 0 });

  function rebuild() {
    const cards = progress.cards ?? {};
    const ids = pool.map((i) => i.id);
    let q: string[];
    if (mode === 'weak') q = shuffle(ids.filter((id) => isWeak(cards[id])), Math.random);
    else if (mode === 'random') q = shuffle(ids, Math.random).slice(0, 20);
    else q = buildQueue(ids, cards, today, { limit: 25, newLimit: 10 });
    setQueue(q); setIdx(0); setFlipped(false); setPicked(null);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!loading) rebuild(); }, [loading, category, mode]);

  const item = MENU_ITEMS.find((i) => i.id === queue[idx]);
  const options = useMemo(() => {
    if (!item) return [];
    if (level === 2) {
      const prices = Array.from(new Set(MENU_ITEMS.filter((x) => x.categoryId === item.categoryId && x.price !== item.price).map((x) => x.price)));
      const wrong = shuffle(prices, Math.random).slice(0, 3);
      while (wrong.length < 3) { const p = Math.round(item.price * (0.6 + Math.random() * 0.8)); if (p !== item.price && !wrong.includes(p)) wrong.push(p); }
      return shuffle([item.price, ...wrong], Math.random).map((p) => ({ label: `${p} ج.م`, ok: p === item.price }));
    }
    if (level === 3) {
      const others = shuffle(MENU_ITEMS.filter((x) => !x.isAddon && x.id !== item.id && x.categoryId === item.categoryId), Math.random).slice(0, 3);
      const fill = others.length < 3 ? shuffle(MENU_ITEMS.filter((x) => !x.isAddon && x.id !== item.id && !others.includes(x)), Math.random).slice(0, 3 - others.length) : [];
      return shuffle([item, ...others, ...fill], Math.random).map((x) => ({ label: `${x.nameAr} (${x.nameEn})`, ok: x.id === item.id }));
    }
    return [];
  }, [item, level]);

  async function grade(g: Grade) {
    if (!item) return;
    const cards = progress.cards ?? {};
    const next = review(cards[item.id] ?? newCard(today), g, today);
    setSession((s) => ({ seen: s.seen + 1, correct: s.correct + (g >= 2 ? 1 : 0) }));
    await update((p) => ({ cards: { ...p.cards, [item.id]: next } }), XP_RULES.flashcardReview + (g >= 2 ? XP_RULES.flashcardCorrect : 0));
    if (g === 0 && mode !== 'random') setQueue((q) => [...q, item.id]); // see again this session
    setIdx((i) => i + 1); setFlipped(false); setPicked(null);
  }
  function choose(i: number) {
    if (picked != null) return;
    setPicked(i); setFlipped(true);
    play(options[i].ok ? 'ok' : 'bad');
  }

  const prompt = item && (level === 3 ? (item.descAr ?? item.components?.map((c) => c.ar).join('، ') ?? `${categoryById(item.categoryId)?.nameAr} – ${item.price} ج.م`) : `${item.nameAr}`);

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="البطاقات التعليمية" subtitle="تكرار متباعد: الأصناف التي تخطئ فيها تعود للمراجعة أسرع" icon={<Layers className="size-6" />}
        actions={<Link to="/menu"><Button variant="secondary" size="sm">رجوع</Button></Link>} />
      <Card>
        <div className="grid gap-2 sm:grid-cols-3">
          <Select value={category} onChange={(e) => setParams({ category: e.target.value })} aria-label="القسم">
            {hasMine && <option value="mine">أصناف قسمي ({focus.menuLabelAr})</option>}
            <option value="all">كل الأقسام</option>
            {MENU_CATEGORIES.filter((c) => c.group !== 'addons').map((c) => <option key={c.id} value={c.id}>{c.nameAr}</option>)}
          </Select>
          <Select value={level} onChange={(e) => { setLevel(Number(e.target.value) as Level); setFlipped(false); setPicked(null); }} aria-label="الصعوبة">
            <option value={1}>المستوى 1: تذكّر وقلب البطاقة</option>
            <option value={2}>المستوى 2: اختر السعر الصحيح</option>
            <option value={3}>المستوى 3: من الوصف إلى اسم الصنف</option>
          </Select>
          <Select value={mode} onChange={(e) => setMode(e.target.value as Mode)} aria-label="الوضع">
            <option value="due">المستحق للمراجعة + جديد</option>
            <option value="weak">الأصناف الضعيفة فقط</option>
            <option value="random">مراجعة عشوائية</option>
          </Select>
        </div>
        <div className="mt-3 flex items-center justify-between text-sm text-muted">
          <span>البطاقة <span className="num">{Math.min(idx + 1, queue.length)}</span> من <span className="num">{queue.length}</span></span>
          <span>جلسة: <span className="num">{session.correct}/{session.seen}</span> صحيح</span>
        </div>
        <div className="mt-2"><Progress value={queue.length ? (idx / queue.length) * 100 : 0} /></div>
      </Card>

      {!item ? (
        <div className="mt-4"><Empty title={queue.length ? 'أنهيت الجلسة 🎉' : 'لا توجد بطاقات في هذا الوضع'}>{queue.length ? `أجبت ${session.correct} من ${session.seen} بشكل صحيح.` : 'جرّب وضعًا أو قسمًا آخر.'}<div className="mt-3 flex justify-center gap-2"><Button size="sm" onClick={rebuild}><RotateCcw className="size-4" />جلسة جديدة</Button><Button size="sm" variant="secondary" onClick={() => setMode('random')}><Shuffle className="size-4" />عشوائي</Button></div></Empty></div>
      ) : (
        <Card className="mt-4">
          <div className="mb-2 flex flex-wrap gap-2">
            <Badge tone="neutral">{categoryById(item.categoryId)?.nameAr}</Badge>
            {isWeak(progress.cards?.[item.id]) && <Badge tone="crimson">صنف ضعيف</Badge>}
            {!progress.cards?.[item.id] && <Badge tone="gold">جديد</Badge>}
          </div>
          <button className="w-full min-h-40 rounded-2xl border-2 border-dashed border-line p-6 text-center" onClick={() => level === 1 && setFlipped(true)} aria-label="اقلب البطاقة">
            <p className={cx('font-bold', level === 3 ? 'text-lg' : 'text-3xl font-display')}>{prompt}</p>
            {level !== 3 && <p className="mt-1 text-muted" dir="ltr">{item.nameEn}</p>}
            {level === 1 && !flipped && <p className="mt-4 text-sm text-teal">اضغط لإظهار التفاصيل</p>}
          </button>
          {options.length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {options.map((o, i) => (
                <button key={i} onClick={() => choose(i)} disabled={picked != null}
                  className={cx('rounded-lg border px-3 py-3 text-start text-sm font-semibold', picked != null && o.ok ? 'border-ok bg-teal-soft text-ok' : picked === i ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal')}>{o.label}</button>
              ))}
            </div>
          )}
          {flipped && <div className="mt-4 rounded-xl bg-surface-2 p-4"><ItemDetails item={item} /></div>}
          {flipped && (level === 1 ? (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Button variant="danger" onClick={() => grade(0)}>لم أتذكر</Button>
              <Button variant="secondary" onClick={() => grade(1)}>صعب</Button>
              <Button onClick={() => grade(2)}>تذكرت</Button>
              <Button variant="gold" onClick={() => grade(3)}>سهل جدًا</Button>
            </div>
          ) : (
            <Button className="mt-4 w-full" onClick={() => grade(options[picked!]?.ok ? 2 : 0)}>التالي</Button>
          ))}
        </Card>
      )}
    </div>
  );
}
