import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Plus, Minus, Trash2, RefreshCw, Check } from 'lucide-react';
import { useBillingPolicy, useMenu, useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Alert, Button, Card, Checkbox, Field, Input, PageHeader, Select, Tabs, Badge } from '@/components/ui';
import { fmtMoney } from '@/lib/format';
import { computeBill, type BillLine } from '@shared/billing';
import { MENU_CATEGORIES, categoryById } from '@shared/data/menu2026';
import { priceText, searchMenu } from '@shared/menuInsights';
import { shuffle } from '@shared/exam';
import { XP_RULES } from '@shared/gamification';

interface Line extends BillLine { choice?: string; needsChoice?: string[] }

function BillView({ lines, guests, show }: { lines: Line[]; guests: number; show: boolean }) {
  const policy = useBillingPolicy();
  const bill = computeBill(lines, { guests, attendingShow: show }, policy);
  return (
    <div className="space-y-3">
      {bill.warnings.map((w) => <Alert key={w} tone="warn">{w}</Alert>)}
      <table className="w-full text-sm">
        <tbody className="divide-y divide-line">
          {bill.steps.map((s) => <tr key={s.labelAr}><td className="py-2 font-semibold">{s.labelAr}</td><td className="py-2 text-xs text-muted" dir="ltr">{s.formula}</td><td className="py-2 text-end num font-bold">{fmtMoney(s.amount)}</td></tr>)}
        </tbody>
      </table>
      <p className="text-xs text-muted">السياسة الحالية: خدمة {policy.serviceRatePercent}% · ضريبة {policy.taxRatePercent}% على {policy.taxBase === 'subtotal' ? 'إجمالي الأصناف' : policy.taxBase === 'subtotal_plus_service' ? 'الأصناف + الخدمة' : 'الأصناف + الخدمة + الرسوم'} · {policy.verified ? <Badge tone="ok">معتمدة</Badge> : <Badge tone="gold">غير معتمدة</Badge>}</p>
    </div>
  );
}

export default function PosSimulator() {
  const [tab, setTab] = useState<'order' | 'cashier'>('order');
  const { items } = useMenu();
  const policy = useBillingPolicy();
  const { update } = useProgress();
  const { play } = usePrefs();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [lines, setLines] = useState<Line[]>([]);
  const [guests, setGuests] = useState(2);
  const [show, setShow] = useState(false);
  const results = useMemo(() => (searchMenu(q, items.filter((i) => i.override.available !== false && (cat === "all" || i.categoryId === cat))) as typeof items).slice(0, 40), [q, cat, items]);

  function add(id: string) {
    const it = items.find((i) => i.id === id)!;
    setLines((ls) => {
      const ex = ls.find((l) => l.itemId === id && !it.choices?.length);
      if (ex) return ls.map((l) => (l === ex ? { ...l, qty: l.qty + 1 } : l));
      return [...ls, { itemId: id, nameAr: it.nameAr, unitPrice: it.effectivePrice, qty: 1, needsChoice: it.choices?.[0]?.options.map((o) => o.ar) }];
    });
  }
  const missingChoices = lines.filter((l) => l.needsChoice && !l.choice).length;

  // Cashier exercise (a set menu prints no prices: its dishes can't be added up)
  const priced = useMemo(() => items.filter((i) => !i.isAddon && i.effectivePrice > 0), [items]);
  const [ex, setEx] = useState(() => newExercise());
  const [answer, setAnswer] = useState('');
  const [checked, setChecked] = useState<null | boolean>(null);
  function newExercise() {
    const picks = shuffle(priced, Math.random).slice(0, 2 + Math.floor(Math.random() * 3));
    return { lines: picks.map((i) => ({ itemId: i.id, nameAr: i.nameAr, unitPrice: i.effectivePrice, qty: 1 + Math.floor(Math.random() * 2) })), guests: 2 + Math.floor(Math.random() * 3), show: policy.showFeePerPerson != null && Math.random() < 0.4 };
  }
  useEffect(() => { if (priced.length && !ex.lines.length) setEx(newExercise()); }, [priced]); // eslint-disable-line react-hooks/exhaustive-deps
  const exBill = computeBill(ex.lines, { guests: ex.guests, attendingShow: ex.show }, policy);

  return (
    <div>
      <PageHeader title="محاكي الكاشير و POS" subtitle="الحساب يتبع سياسة الفوترة التي تعتمدها الإدارة في الإعدادات" icon={<Calculator className="size-6" />} actions={<Link to="/menu"><Button variant="secondary" size="sm">رجوع</Button></Link>} />
      <Tabs tabs={[{ id: 'order', label: 'إنشاء طلب' }, { id: 'cashier', label: 'تمرين الكاشير' }]} value={tab} onChange={setTab} />
      {tab === 'order' ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
          <Card title="الأصناف">
            <div className="grid gap-2 sm:grid-cols-2 mb-3">
              <Input placeholder="ابحث بالعربي أو الإنجليزي…" value={q} onChange={(e) => setQ(e.target.value)} />
              <Select value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">كل الأقسام</option>{MENU_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.nameAr}</option>)}</Select>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 max-h-[60vh] overflow-y-auto">
              {results.map((i) => (
                <button key={i.id} onClick={() => add(i.id)} className="rounded-lg border border-line p-2 text-start hover:border-teal">
                  <p className="text-sm font-semibold">{i.nameAr}</p>
                  <p className="text-xs text-muted">{categoryById(i.categoryId)?.nameAr}</p>
                  <p className="text-sm num font-bold text-teal">{priceText(i.effectivePrice)}</p>
                </button>
              ))}
            </div>
          </Card>
          <Card title="الفاتورة">
            <div className="grid grid-cols-2 gap-2 mb-3">
              <Field label="عدد الأفراد"><Input type="number" min={1} value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))} /></Field>
              {policy.showFeePerPerson != null && <div className="flex items-end pb-2"><Checkbox checked={show} onChange={setShow} label="حضور العرض الفني" /></div>}
            </div>
            {lines.length === 0 ? <p className="text-sm text-muted">أضف أصنافًا من القائمة.</p> : (
              <ul className="mb-3 divide-y divide-line">
                {lines.map((l, idx) => (
                  <li key={idx} className="py-2">
                    <div className="flex items-center gap-2">
                      <span className="flex-1 text-sm font-semibold">{l.nameAr}</span>
                      <button className="rounded p-1 hover:bg-surface-2" onClick={() => setLines((ls) => ls.map((x, j) => (j === idx ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))} aria-label="إنقاص"><Minus className="size-4" /></button>
                      <span className="num w-6 text-center">{l.qty}</span>
                      <button className="rounded p-1 hover:bg-surface-2" onClick={() => setLines((ls) => ls.map((x, j) => (j === idx ? { ...x, qty: x.qty + 1 } : x)))} aria-label="زيادة"><Plus className="size-4" /></button>
                      <span className="num w-20 text-end text-sm">{fmtMoney(l.unitPrice * l.qty)}</span>
                      <button className="rounded p-1 text-crimson hover:bg-crimson-soft" onClick={() => setLines((ls) => ls.filter((_, j) => j !== idx))} aria-label="حذف"><Trash2 className="size-4" /></button>
                    </div>
                    {l.needsChoice && (
                      <Select className="mt-1 h-8" value={l.choice ?? ''} onChange={(e) => setLines((ls) => ls.map((x, j) => (j === idx ? { ...x, choice: e.target.value } : x)))}>
                        <option value="">⚠️ اختيار إلزامي — اسأل الضيف</option>{l.needsChoice.map((o) => <option key={o}>{o}</option>)}
                      </Select>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {missingChoices > 0 && <div className="mb-3"><Alert tone="warn">{missingChoices} صنف بحاجة لاختيار إلزامي من الضيف قبل إرسال الطلب.</Alert></div>}
            <BillView lines={lines} guests={guests} show={show} />
          </Card>
        </div>
      ) : !priced.length ? (
        <Card title="احسب الإجمالي المستحق"><p className="text-sm text-muted">المنيو ده مفيهوش أصناف بأسعار، فمفيش فاتورة تتحسب. التمرين هيشتغل أول ما تتحط الأسعار.</p></Card>
      ) : (
        <Card title="احسب الإجمالي المستحق" subtitle="تمرين: احسب الفاتورة يدويًا ثم تحقق" actions={<Button size="sm" variant="secondary" onClick={() => { setEx(newExercise()); setAnswer(''); setChecked(null); }}><RefreshCw className="size-4" />طلب جديد</Button>}>
          <ul className="mb-3 text-sm space-y-1">{ex.lines.map((l) => <li key={l.itemId} className="flex justify-between"><span>{l.qty} × {l.nameAr}</span><span className="num">{l.unitPrice} ج.م</span></li>)}</ul>
          <p className="text-sm text-muted mb-3">عدد الأفراد: <span className="num">{ex.guests}</span> · {policy.showFeePerPerson != null ? (ex.show ? 'يحضرون العرض الفني' : 'بدون عرض') : ''}</p>
          <div className="flex gap-2 max-w-sm">
            <Input type="number" step="0.01" placeholder="الإجمالي بالجنيه" value={answer} onChange={(e) => setAnswer(e.target.value)} />
            <Button onClick={async () => { const ok = Math.abs(Number(answer) - exBill.total) <= 0.5; setChecked(ok); play(ok ? 'ok' : 'bad'); if (ok) await update(() => ({}), XP_RULES.challengeCorrect); }}><Check className="size-4" />تحقق</Button>
          </div>
          {checked !== null && <div className="mt-4">{checked ? <Alert tone="ok">إجابة صحيحة!</Alert> : <Alert tone="error">غير صحيح. راجع خطوات الحساب:</Alert>}<div className="mt-3"><BillView lines={ex.lines} guests={ex.guests} show={ex.show} /></div></div>}
        </Card>
      )}
    </div>
  );
}
