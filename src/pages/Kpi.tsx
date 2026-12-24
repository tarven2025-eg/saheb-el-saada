import { useState } from 'react';
import { useBranch } from '@/lib/branch';
import { where } from 'firebase/firestore';
import { BarChart3, Calculator, Lock, Unlock, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useKpiConfig, useRestaurantProfile } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, Field, Input, PageHeader, Select, SidePanel, Table, Textarea, useToast } from '@/components/ui';
import { fmtDateTime, fmtNum, monthLabel } from '@/lib/format';
import { localDate, monthKey, prevMonths } from '@shared/dates';
import { positionById, isSaadaRules } from '@shared/roles';
import { SECTIONS, SECTION_IDS, sectionOf, trackOf, isSectionId } from '@shared/sections';
import type { MonthlyKpiDoc, EmployeeDoc } from '@shared/types';

function PracticalEntry({ month, max }: { month: string; max: number }) {
  const toast = useToast();
  const { rid } = useAuth();
  const emps = useCollection<EmployeeDoc>('employees', [], 'pe');
  const scores = useCollection<{ employeeId: string; score: number; note: string; enteredByName: string }>('practicalScores', [where('month', '==', month)], `ps${month}`);
  const [draft, setDraft] = useState<Record<string, { score: string; note: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  // Bar / kitchen / feteer / shisha are rated by their section manager (صفحة الأقسام), not here.
  const { inBranch } = useBranch();
  const list = emps.data.filter(inBranch).filter((e) => e.accessRole !== 'gm' && e.status !== 'suspended' && !(isSaadaRules(rid) && trackOf(sectionOf(e)) !== 'standard'));
  async function save(id: string) {
    const d = draft[id]; if (!d) return;
    setBusy(id);
    try { await call('setPracticalScore', { employeeId: id, month, score: d.score === '' ? null : Number(d.score), note: d.note }); toast('ok', 'تم حفظ الدرجة'); setDraft((x) => { const n = { ...x }; delete n[id]; return n; }); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }
  const done = list.filter((e) => scores.data.some((s) => s.employeeId === e.id)).length;
  return (
    <Card className="mt-4" title={`إدخال الدرجة العملية (من ${max}) — ${monthLabel(month)}`} subtitle={`التقييم العملي بيتعمل بره الموقع؛ اكتب درجة كل موظف هنا ثم اضغط "حساب الكل". تم إدخال ${done} من ${list.length}`}>
      <div className="space-y-2">
        {list.map((e) => {
          const cur = scores.data.find((s) => s.employeeId === e.id);
          const d = draft[e.id] ?? { score: cur ? String(cur.score) : '', note: cur?.note ?? '' };
          const dirty = !!draft[e.id];
          return (
            <div key={e.id} className="grid items-center gap-2 rounded-xl border border-line p-2 sm:grid-cols-[1fr_110px_1fr_auto]">
              <div><p className="font-semibold text-sm">{e.fullName}</p><p className="text-xs text-muted">{positionById(e.positionId)?.titleAr}{cur ? ` · أدخلها ${cur.enteredByName}` : ''}</p></div>
              <Input type="number" min={0} max={max} step="0.5" inputMode="decimal" placeholder={`0 – ${max}`} value={d.score} onChange={(ev) => setDraft({ ...draft, [e.id]: { ...d, score: ev.target.value } })} aria-label="الدرجة العملية" />
              <Input placeholder="ملاحظة (اختياري)" value={d.note} onChange={(ev) => setDraft({ ...draft, [e.id]: { ...d, note: ev.target.value } })} />
              <Button size="sm" disabled={!dirty} loading={busy === e.id} onClick={() => save(e.id)}>حفظ</Button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

type K = MonthlyKpiDoc & { id: string; employeeName: string; reopenHistory?: { by: string; at: string; reason: string }[]; lockedByName?: string; computedByName?: string };

export default function Kpi() {
  const { profile } = useRestaurantProfile();
  if (profile.evalMode === 'none') return <Empty title="مطعمك شغال من غير KPI">غيّر نظام التقييم من الإعدادات ← مطعمي لو حابب تشغّله.</Empty>;
  return <KpiPage />;
}

function KpiPage() {
  const { role, rid } = useAuth();
  const toast = useToast();
  const cfg = useKpiConfig();
  const [month, setMonth] = useState(monthKey(localDate()));
  const list = useCollection<K>('monthlyKPI', [where('month', 'in', prevMonths(month, 3))], `k${month}`);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<K | null>(null);
  const [reason, setReason] = useState('');
  const [sec, setSec] = useState('all');
  const secOfK = (k: K) => (isSectionId((k as { section?: string }).section) ? (k as { section?: string }).section : sectionOf({ positionId: k.positionId, department: (k as { department?: string }).department }));
  const cur = list.data.filter((k) => k.month === month && k.result && (sec === 'all' || secOfK(k) === sec)).sort((a, b) => b.result.total - a.result.total);
  const run = async (fn: string, data: object, msg: string) => {
    setBusy(true);
    try { const r = await call<Record<string, number>>(fn, data); const L: Record<string, string> = { computed: 'محسوب', skippedLocked: 'مقفل (لم يتغير)', locked: 'تم قفله', ok: '' }; toast('ok', `${msg} ${Object.entries(r).filter(([k]) => L[k]).map(([k, v]) => `${L[k]}: ${v}`).join(' · ')}`); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  const [summary, setSummary] = useState<string | null>(null);
  const [sumBusy, setSumBusy] = useState(false);
  const summarize = async () => {
    setSumBusy(true); setSummary(null);
    try {
      const r = await call<{ answer: string }>('aiAssistant', { month, messages: [{ role: 'user', content: `لخّصلي KPI كل الموظفين لشهر ${monthLabel(month)}: درجة وتقدير كل موظف، أهم نقطة قوة وأهم حاجة محتاج يحسنها، الحضور والأجازات، وفي الآخر ملخص عام للفريق ومين محتاج متابعة.` }] });
      setSummary(r.answer);
    } catch (e) { toast('error', errorMessage(e)); }
    setSumBusy(false);
  };
  const hist = (eid: string) => prevMonths(month, 3).reverse().map((m) => list.data.find((k) => k.employeeId === eid && k.month === m));

  return (
    <div>
      <PageHeader title="مؤشرات الأداء الشهرية (KPI)" subtitle={`نظري ${cfg.theoreticalSource === 'daily' ? `${cfg.daily.accuracy + cfg.daily.commitment + cfg.daily.mission} (التدريب اليومي ومهمة الأسبوع)` : `${Object.values(cfg.theoretical).reduce((a, b) => a + b, 0)} (الاختبارات)`} + عملي ${cfg.practicalPoints} ${cfg.practicalSource === 'manual' ? '(يُدخل يدويًا)' : '(من التقييمات)'} نقطة · سياسة البيانات الناقصة: ${cfg.missingDataPolicy === 'renormalize' ? 'استبعاد وإعادة تحجيم' : 'صفر'}`} icon={<BarChart3 className="size-6" />}
        actions={<><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" /><Button loading={busy} onClick={() => run('computeMonthlyKpi', { month }, 'تم الحساب.')}><Calculator className="size-4" />حساب الكل</Button><Button variant="secondary" loading={busy} onClick={() => run('lockMonthlyKpi', { month }, 'تم القفل.')}><Lock className="size-4" />قفل الشهر</Button><Button variant="secondary" loading={sumBusy} onClick={summarize}><Sparkles className="size-4" />ملخص بالذكاء الاصطناعي</Button></>} />
      {summary && <Card className="mb-4" title={`ملخص الذكاء الاصطناعي — ${monthLabel(month)}`} actions={<Button size="sm" variant="ghost" onClick={() => setSummary(null)}>إخفاء</Button>}><div className="whitespace-pre-wrap text-sm leading-7">{summary}</div></Card>}
      <Alert tone="info">الـKPI بيتحسب لوحده كل يوم الصبح: النظري من التدريب اليومي (الدقة + الالتزام)، والعملي من الدرجة اللي بتدخلها الإدارة + الحضور من ملف الحضور اليومي. نقاط XP والتدريب الحر لا تدخل. التقييمات المتكررة تُحسب بالمتوسط. التقدير توصية لمراجعة الإدارة.{isSaadaRules(rid) && <> أقسام البار والمطبخ والفطير: 50% حضور والتزام + 20% مدير القسم + 30% تشييك مفاجئ على القسم كله. الشيشة: 40% حضور + 60% مدير الشيشة (من صفحة الأقسام).</>}</Alert>
      {cur.some((k) => k.result.incomplete && !k.locked) && <div className="mt-3"><Alert tone="warn">{cur.filter((k) => k.result.incomplete).length} سجل ببيانات ناقصة — راجع "كيف حُسب؟" قبل القفل؛ قد يكون الموظف لم يؤدِ اختبارًا متاحًا.</Alert></div>}
      {cfg.practicalSource === 'manual' && <PracticalEntry month={month} max={cfg.practicalPoints} />}
      <Card className="mt-4" title={monthLabel(month)} subtitle={`${cur.length} موظف · ${cur.filter((k) => k.locked).length} مقفل`} actions={<Select aria-label="القسم" value={sec} onChange={(e) => setSec(e.target.value)} className="w-auto"><option value="all">كل الأقسام</option>{SECTION_IDS.map((x) => <option key={x} value={x}>{SECTIONS[x].ar}</option>)}</Select>}>
        <Table head={['الموظف', 'الوظيفة', 'الإجمالي', 'نظري', 'عملي', 'التقدير', 'بيانات', '3 أشهر', 'الحالة', '']} empty={!cur.length}>
          {cur.map((k) => (
            <tr key={k.id}>
              <td className="px-3 py-2 font-semibold">{k.employeeName}{(k as { track?: string }).track === 'no_section' && <span className="block text-xs text-crimson">حدد قسمه من صفحة الأقسام</span>}</td><td className="px-3 py-2">{positionById(k.positionId)?.titleAr}{(() => { const x = secOfK(k); return x ? <span className="block text-xs text-muted">{SECTIONS[x as keyof typeof SECTIONS]?.ar}</span> : null; })()}</td>
              <td className="px-3 py-2 num font-extrabold">{fmtNum(k.result.total, 1)}</td><td className="px-3 py-2 num">{fmtNum(k.result.theoretical, 1)}</td><td className="px-3 py-2 num">{fmtNum(k.result.practical, 1)}</td>
              <td className="px-3 py-2"><Badge tone={k.result.total >= 80 ? 'ok' : k.result.total >= 70 ? 'gold' : 'crimson'}>{k.result.gradeAr}</Badge></td>
              <td className="px-3 py-2">{k.result.incomplete ? <Badge tone="gold">ناقصة</Badge> : <Badge tone="ok">مكتملة</Badge>}</td>
              <td className="px-3 py-2 num text-xs">{hist(k.employeeId).map((h) => (h ? fmtNum(h.result.total, 0) : '—')).join(' ← ')}</td>
              <td className="px-3 py-2">{k.locked ? <Badge tone="neutral"><Lock className="size-3" />مقفل</Badge> : <Badge tone="teal">مفتوح</Badge>}</td>
              <td className="px-3 py-2"><Button size="sm" variant="ghost" onClick={() => { setOpen(k); setReason(''); }}>كيف حُسب؟</Button></td>
            </tr>
          ))}
        </Table>
      </Card>
      <SidePanel open={!!open} onClose={() => setOpen(null)} title={open ? `${open.employeeName} — ${monthLabel(open.month)}` : ''}>
        {open && (
          <>
            <Card>
              <p className="text-4xl font-extrabold num">{fmtNum(open.result.total, 1)} <span className="text-base text-muted">/ 100</span></p>
              <p className="mt-1">{open.result.gradeAr} · معامل التحجيم <span className="num">{fmtNum(open.result.scaleFactor, 2)}</span></p>
              <p className="mt-1 text-xs text-muted">حُسب بواسطة {open.computedByName ?? open.computedBy} · {fmtDateTime(open.computedAt)}{open.locked && ` · قُفل بواسطة ${open.lockedByName ?? ''}`}</p>
            </Card>
            <Card title="المكونات والمعادلات">
              <ul className="space-y-2">
                {open.result.components.map((c) => (
                  <li key={c.key} className="rounded-xl border border-line p-3 text-sm">
                    <div className="flex justify-between gap-2"><b>{c.labelAr} <Badge tone={c.group === 'theoretical' ? 'teal' : 'gold'}>{c.group === 'theoretical' ? 'نظري' : 'عملي'}</Badge></b><span className="num font-bold">{c.earnedPoints == null ? 'لا بيانات' : fmtNum(c.earnedPoints, 1)} / {fmtNum(c.maxPoints, 1)}</span></div>
                    <p className="mt-1 text-xs text-muted">{c.formulaAr}</p>
                    {c.sources.length > 0 && <p className="mt-1 text-[11px] text-muted" dir="ltr">sources: {c.sources.slice(0, 6).join(', ')}{c.sources.length > 6 ? '…' : ''}</p>}
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="الفئات العملية الخمس (متوسط التقييمات)">
              <ul className="space-y-1 text-sm">{open.result.practicalByCategory.map((c) => <li key={c.category} className="flex justify-between"><span>{c.labelAr}</span><span className="num">{c.percent == null ? '—' : `${c.percent}%`}</span></li>)}</ul>
            </Card>
            <Card>{open.result.notesAr.map((n) => <p key={n} className="text-sm text-muted">• {n}</p>)}</Card>
            {open.reopenHistory?.length ? <Card title="سجل إعادة الفتح">{open.reopenHistory.map((h) => <p key={h.at} className="text-sm">{h.by} · {h.at.slice(0, 16)} — {h.reason}</p>)}</Card> : null}
            <Card>
              {!open.locked ? (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" loading={busy} onClick={() => run('computeMonthlyKpi', { month: open.month, employeeId: open.employeeId }, 'تمت إعادة الحساب.')}><Calculator className="size-4" />إعادة حساب</Button>
                  <Button size="sm" variant="secondary" loading={busy} onClick={() => run('lockMonthlyKpi', { month: open.month, employeeId: open.employeeId }, 'تم القفل.')}><Lock className="size-4" />قفل</Button>
                </div>
              ) : role === 'gm' ? (
                <div className="space-y-2">
                  <Field label="سبب إعادة الفتح (يُسجل في التدقيق)"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                  <Button size="sm" variant="danger" disabled={!reason.trim()} loading={busy} onClick={async () => { await run('reopenMonthlyKpi', { month: open.month, employeeId: open.employeeId, reason }, 'تمت إعادة الفتح.'); setOpen(null); }}><Unlock className="size-4" />إعادة فتح</Button>
                </div>
              ) : <p className="text-sm text-muted">السجل مقفل. إعادة الفتح تتطلب الإدارة العليا مع سبب موثق.</p>}
            </Card>
          </>
        )}
      </SidePanel>
    </div>
  );
}
