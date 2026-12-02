import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Split } from 'lucide-react';
import { Button, Card, PageHeader, Badge, Input, Tabs, cx } from '@/components/ui';
import { usePrefs } from '@/lib/prefs';
import { similarItemTraps } from '@shared/menuInsights';
import { categoryById } from '@shared/data/menu2026';
import { matchesQuery } from '@shared/arabic';
import { shuffle } from '@shared/exam';
import { useSection } from '@/lib/section';

export default function Traps() {
  const { allowedItems, allowed } = useSection();
  const traps = useMemo(() => (allowed === null ? similarItemTraps() : similarItemTraps(allowedItems)), [allowed, allowedItems]);
  const [tab, setTab] = useState<'list' | 'quiz'>('list');
  const [q, setQ] = useState('');
  const quiz = useMemo(() => shuffle(traps.filter((t) => t.a.price !== t.b.price), Math.random).slice(0, 10), [traps]);
  const [qi, setQi] = useState(0);
  const [ans, setAns] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const { play } = usePrefs();
  const list = traps.filter((t) => matchesQuery([t.a.nameAr, t.a.nameEn, t.b.nameAr, t.b.nameEn], q));
  const cur = quiz[qi];
  const label = (x: typeof traps[number]['a']) => `${x.nameAr} – ${categoryById(x.categoryId)?.nameAr}`;
  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title="الأصناف المتشابهة والفخاخ" subtitle={`${traps.length} زوجًا مستخرجًا تلقائيًا من المنيو الرسمي (نفس الاسم أو اسم متشابه مع اختلاف السعر أو القسم)`} icon={<Split className="size-6" />} actions={<Link to="/menu"><Button variant="secondary" size="sm">رجوع</Button></Link>} />
      <Tabs tabs={[{ id: 'list', label: 'القائمة' }, { id: 'quiz', label: 'اختبر نفسك' }]} value={tab} onChange={setTab} />
      {tab === 'list' ? (
        <>
          <Input placeholder="ابحث عن صنف…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {list.map((t) => (
              <Card key={t.a.id + t.b.id}>
                <Badge tone="gold">{t.reasonAr}</Badge>
                <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                  {[t.a, t.b].map((x) => <div key={x.id} className="rounded-lg bg-surface-2 p-2"><p className="font-bold">{x.nameAr}</p><p className="text-muted" dir="ltr">{x.nameEn}</p><p className="text-muted">{categoryById(x.categoryId)?.nameAr}</p><p className="num font-bold text-teal">{x.price} ج.م</p></div>)}
                </div>
                <ul className="mt-2 list-disc ps-5 text-xs text-muted">{t.differences.map((d) => <li key={d}>{d}</li>)}</ul>
              </Card>
            ))}
          </div>
        </>
      ) : cur ? (
        <Card>
          <p className="text-sm text-muted">سؤال <span className="num">{qi + 1}/{quiz.length}</span> · النتيجة <span className="num">{score}</span></p>
          <p className="mt-2 text-lg font-bold">أيهما أعلى سعرًا؟</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[cur.a, cur.b].map((x) => {
              const higher = cur.a.price > cur.b.price ? cur.a.id : cur.b.id;
              return <button key={x.id} disabled={!!ans} onClick={() => { setAns(x.id); const ok = x.id === higher; play(ok ? 'ok' : 'bad'); if (ok) setScore((s) => s + 1); }}
                className={cx('rounded-xl border px-3 py-4 text-start font-semibold', ans && x.id === higher ? 'border-ok bg-teal-soft' : ans === x.id ? 'border-crimson bg-crimson-soft' : 'border-line hover:border-teal')}>{label(x)}{ans && <span className="block num text-teal">{x.price} ج.م</span>}</button>;
            })}
          </div>
          {ans && <Button className="mt-3 w-full" onClick={() => { setAns(null); setQi((i) => i + 1); }}>التالي</Button>}
        </Card>
      ) : <Card className="text-center"><p className="text-3xl font-extrabold num">{score}/{quiz.length}</p><Button className="mt-3" onClick={() => { setQi(0); setScore(0); }}>إعادة</Button></Card>}
    </div>
  );
}
