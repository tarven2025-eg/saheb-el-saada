import { useMemo, useState } from 'react';
import { MAIN_BRANCH, useBranch, useMyBranch } from '@/lib/branch';
import { where } from 'firebase/firestore';
import { CalendarCheck, FileSpreadsheet, Download, Pencil, Sparkles, CheckCircle2, Plus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useBrand } from '@/lib/brand';
import { useDuties } from '@/lib/duties';
import { useCollection, useDocData, useKpiConfig, useKpiOn, useShifts } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { readRowsWithFills, downloadCsv } from '@/lib/sheetFile';
import { Alert, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtDateTime, monthLabel } from '@/lib/format';
import { localDate, monthKey } from '@shared/dates';
import type { AttendanceDayDoc, EmployeeDoc, MonthlyKpiDoc } from '@shared/types';
import { summarizeMonth, absencePenaltyOf, type ShiftDef } from '@shared/attendance';
import { parseSheet, SHEET_STATUS_AR, type SheetRow, type SheetStatus } from '@shared/dailySheet';
import { toCsv } from '@shared/csv';
import { positionById } from '@shared/roles';
import type { OffCheck } from '@shared/offCheck';
import { branchDocId } from '@shared/branchScope';
import { LeavePermits } from '@/components/LeavePermits';

export type Day = AttendanceDayDoc & { id: string; employeeName: string; note?: string | null; source?: string; uploadedByName?: string };
type Tone = 'ok' | 'gold' | 'crimson' | 'neutral' | 'teal' | 'green' | 'black';

/** One label for a day, the same everywhere. */
export function dayLabel(d: Pick<Day, 'status' | 'lateMinutes' | 'excused'>): [string, Tone] {
  if (d.status === 'off') return ['أجازة', 'neutral'];
  if (d.status === 'absent') return d.excused ? ['غياب بإذن', 'green'] : ['غياب بدون إذن', 'black'];
  if (d.lateMinutes > 0) return d.excused ? [`متأخر ${d.lateMinutes} د بإذن`, 'green'] : [`متأخر ${d.lateMinutes} د`, 'crimson'];
  return ['حاضر', 'ok'];
}
const statusOf = (d: Day): SheetStatus => (d.status === 'off' ? 'off' : d.excused ? 'permission' : d.status === 'absent' ? 'absent' : 'normal');

interface Preview {
  rows: { line: number; code: string; name: string; employeeId: string | null; employeeName: string | null; time: string | null; status: SheetStatus; labelAr: string; lateMinutes: number; excused: boolean; problem: string | null; note: string; /** found by his code, but the file calls him something else */ warn?: string }[];
  missing: { id: string; name: string; code: string }[];
  saved: number;
  counts: Record<string, number>;
  offChecks?: OffCheck[];
}
const LABEL_TONE: Record<string, Tone> = { 'حاضر': 'ok', 'متأخر': 'crimson', 'متأخر بإذن': 'green', 'غياب بإذن': 'green', 'غياب بدون إذن': 'black', 'أجازة': 'neutral', 'مشكلة': 'gold' };

const CHECK_TITLE: Record<OffCheck['kind'], string> = {
  too_many: 'أجازات أكتر من المسموح', came_on_off: 'حضر يوم أجازته', off_not_planned: 'أجازة مش في الجدول', absent_on_off: 'غياب في يوم أجازته', no_table: 'أسابيع من غير جدول إجازات',
};
/** The attendance file compared with the weekly off-days tables: warnings only, the file is the final word. */
function OffChecks({ checks }: { checks?: OffCheck[] }) {
  const [all, setAll] = useState(false);
  if (!checks?.length) return null;
  const kinds = (Object.keys(CHECK_TITLE) as OffCheck['kind'][]).filter((k) => checks.some((c) => c.kind === k));
  return (
    <div className="mb-3">
      <Alert tone="warn" title={`الملف مش مطابق لجدول الإجازات في ${checks.length} حاجة — راجعها`}>
        <p className="mb-1 text-xs">الحفظ مش متوقف — ملف الحضور هو التأكيد النهائي. لو فيه غلط صلّح السطر في الملف وارفعه تاني، أو عدّل اليوم من «السجلات».</p>
        {kinds.map((k) => {
          const list = checks.filter((c) => c.kind === k);
          return (
            <div key={k} className="mt-2">
              <p className="font-bold">{CHECK_TITLE[k]} ({list.length})</p>
              {(all ? list : list.slice(0, 6)).map((c, i) => <p key={`${k}${i}`}>{c.kind === 'no_table' ? c.problem : <>سطر <span className="num">{c.line}</span>: {c.code} {c.name} — {c.problem}</>}</p>)}
            </div>
          );
        })}
        {!all && checks.length > 6 && <button type="button" className="mt-2 font-bold underline" onClick={() => setAll(true)}>اعرض الكل</button>}
      </Alert>
    </div>
  );
}

/** Found by the code while the file has another name: saved for the code's owner, so whoever uploads must see it first. */
function NameWarnings({ rows }: { rows?: { line: number; code: string; name: string; warn?: string }[] }) {
  const list = (rows ?? []).filter((r) => r.warn);
  if (!list.length) return null;
  return (
    <div className="mb-3">
      <Alert tone="warn" title={`${list.length === 1 ? 'اسم مش راكب' : `${list.length} أسماء مش راكبة`} على الكود — راجع قبل ما تحفظ`}>
        {list.slice(0, 10).map((r) => <p key={r.line}>سطر <span className="num">{r.line}</span>: {r.code} {r.name} — {r.warn}</p>)}
        {list.length > 10 && <p>و{list.length - 10} كمان…</p>}
        <p className="mt-1 text-xs">لو هو نفس الشخص احفظ عادي. لو حد تاني صلّح الكود أو الاسم في الملف وارفعه تاني.</p>
      </Alert>
    </div>
  );
}

/** Supervisor uploads today's file → the site reads it, shows what it understood, then saves. The AI summarises it. */
function UploadDay() {
  const toast = useToast();
  const [date, setDate] = useState(localDate());
  const [file, setFile] = useState<string>('');
  const [rows, setRows] = useState<SheetRow[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [prev, setPrev] = useState<Preview | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const last = useDocData<{ uploadedByName: string; uploadedAt: unknown; saved: number }>(`attendanceUploads/${branchDocId(date, useMyBranch())}`);

  const reset = () => { setRows(null); setErrors([]); setPrev(null); setSaved(false); setSummary(null); setFile(''); };
  async function template() {
    setBusy('tpl');
    try {
      const r = await call<{ employees: { code: string; name: string }[] }>('attendanceTemplate', {});
      downloadCsv(`حضور-${date}.csv`, toCsv([
        [`حضور يوم ${date} — اكتب وقت الحضور زي 8:30 (سيبه فاضي لو مجاش). الحالة: سيبها فاضية لو عادي، أو اكتب: إذن / أجازة / غياب`],
        ['الكود', 'الاسم', 'وقت الحضور', 'الحالة', 'ملاحظات'],
        ...r.employees.map((e) => [e.code, e.name, '', '', '']),
      ]));
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }
  async function pick(f: File) {
    reset(); setFile(f.name); setBusy('read');
    try {
      const g = await readRowsWithFills(f);
      const parsed = parseSheet(g.rows, { fills: g.fills });
      setErrors(parsed.errors);
      if (parsed.rows.length) {
        setRows(parsed.rows);
        setPrev(await call<Preview>('uploadDailyAttendance', { date, rows: parsed.rows, dryRun: true, fileName: f.name }));
      }
    } catch (e) { setErrors([errorMessage(e)]); }
    setBusy(null);
  }
  async function save() {
    if (!rows) return;
    setBusy('save');
    try {
      const r = await call<Preview>('uploadDailyAttendance', { date, rows, fileName: file });
      setPrev(r); setSaved(true); toast('ok', `اتحفظ حضور ${r.saved} موظف`);
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }
  async function aiSummary() {
    setBusy('ai');
    try {
      const r = await call<{ answer: string }>('aiAssistant', { month: monthKey(date), date, messages: [{ role: 'user', content: `لخّصلي حضور يوم ${date}: مين اتأخر (بإذن ومن غير إذن)، مين غاب، ومين أجازة. وبعدين قولي مين بيتكرر تأخيره أو غيابه الشهر ده، وإيه اللي محتاج أعمله.` }] });
      setSummary(r.answer);
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }
  const problems = prev?.rows.filter((r) => r.problem) ?? [];

  return (
    <div className="space-y-4">
      <Card title="رفع حضور يوم" subtitle="ملف Excel واحد كل يوم: الكود، الاسم، وقت الحضور، والحالة (إذن / أجازة / غياب)">
        <div className="grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
          <Field label="اليوم"><Input type="date" value={date} max={localDate()} onChange={(e) => { setDate(e.target.value); reset(); }} /></Field>
          <Field label="ملف الحضور (Excel أو CSV)"><Input type="file" accept=".xlsx,.csv,.xls" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ''; }} /></Field>
          <Button variant="secondary" loading={busy === 'tpl'} onClick={template}><Download className="size-4" />نزّل النموذج</Button>
        </div>
        {last.data && <p className="mt-2 text-xs text-muted">اليوم ده اترفع قبل كده ({last.data.saved} موظف) بواسطة {last.data.uploadedByName} · {fmtDateTime(last.data.uploadedAt)}. لو رفعت تاني هيتحدث.</p>}
        <ul className="mt-3 space-y-1 text-xs text-muted">
          <li>• <b>وقت الحضور:</b> زي 8:30 أو 5:10 م. لو فاضي يبقى مجاش.</li>
          <li>• <b>الحالة:</b> {(Object.keys(SHEET_STATUS_AR) as SheetStatus[]).map((k) => SHEET_STATUS_AR[k]).join(' · ')}</li>
          <li>• متأخر بإذن أو غايب بإذن = <b>مفيش خصم</b>. التأخير بيتحسب لوحده من ميعاد الوردية بعد 10 دقايق سماح.</li>
        </ul>
        {busy === 'read' && <p className="mt-3 text-sm text-muted">بنقرا الملف…</p>}
        {errors.length > 0 && <div className="mt-3"><Alert tone="warn" title="ملاحظات على الملف">{errors.slice(0, 8).map((e) => <p key={e}>{e}</p>)}</Alert></div>}
      </Card>

      {prev && (
        <Card title={saved ? 'اتحفظ ✅' : 'راجع قبل الحفظ'} subtitle={file} actions={!saved ? <Button loading={busy === 'save'} onClick={save} disabled={!prev.rows.some((r) => r.employeeId && !r.problem)}><CheckCircle2 className="size-4" />تأكيد وحفظ</Button> : <Button variant="secondary" loading={busy === 'ai'} onClick={aiSummary}><Sparkles className="size-4" />ملخص بالذكاء الاصطناعي</Button>}>
          <div className="mb-3 flex flex-wrap gap-2">{Object.entries(prev.counts).map(([k, v]) => <Badge key={k} tone={LABEL_TONE[k] ?? 'neutral'}>{k}: <span className="num">{v}</span></Badge>)}</div>
          <OffChecks checks={prev.offChecks} />
          <NameWarnings rows={prev.rows} />
          {problems.length > 0 && <div className="mb-3"><Alert tone="warn" title={`${problems.length} سطر فيهم مشكلة ومش هيتحفظوا`}>{problems.slice(0, 10).map((p) => <p key={p.line}>سطر {p.line}: {p.code} {p.name} — {p.problem}</p>)}{problems.some((p) => p.problem === 'مش متسجل في الموقع') && <p className="mt-1">ضيف الموظفين دول من صفحة الموظفين (استيراد من Excel) وبعدين ارفع تاني.</p>}</Alert></div>}
          {prev.missing.length > 0 && <p className="mb-3 text-sm text-muted">موظفين مش موجودين في الملف ({prev.missing.length}): {prev.missing.slice(0, 15).map((m) => m.name).join('، ')}{prev.missing.length > 15 ? '…' : ''} — مش هيتسجلهم حاجة النهارده.</p>}
          <Table head={['سطر', 'الكود', 'الموظف', 'وقت الحضور', 'النتيجة', 'ملاحظات']} empty={!prev.rows.length}>
            {prev.rows.map((r) => (
              <tr key={r.line} className={r.problem ? 'bg-crimson-soft' : ''}>
                <td className="px-3 py-1.5 num">{r.line}</td><td className="px-3 py-1.5 num">{r.code}</td>
                <td className="px-3 py-1.5 font-semibold">{r.employeeName ?? r.name}{r.warn && <span className="block text-xs font-semibold text-gold">في الملف: {r.name}</span>}</td>
                <td className="px-3 py-1.5 num">{r.time ?? '—'}</td>
                <td className="px-3 py-1.5">{r.problem ? <Badge tone="crimson">{r.problem}</Badge> : <Badge tone={LABEL_TONE[r.labelAr] ?? 'neutral'}>{r.lateMinutes ? `${r.labelAr} (${r.lateMinutes} د)` : r.labelAr}</Badge>}</td>
                <td className="px-3 py-1.5 text-xs text-muted">{r.note}</td>
              </tr>
            ))}
          </Table>
          {summary && <div className="mt-4 rounded-xl bg-surface-2 p-4"><p className="mb-2 flex items-center gap-2 font-bold"><Sparkles className="size-4 text-teal" />ملخص الذكاء الاصطناعي</p><div className="whitespace-pre-wrap text-sm leading-7">{summary}</div></div>}
        </Card>
      )}
    </div>
  );
}

interface MonthPreview {
  from: string; to: string; saved: number; skippedLocked: number; counts: Record<string, number>;
  employees: { employeeId: string; code: string; name: string; days: number; present: number; late: number; lateExcused: number; off: number; absentExcused: number; absentUnexcused: number; lateMinutes: number }[];
  problems: { line: number; code: string; name: string; date: string; problem: string }[];
  missing: { id: string; name: string; code: string }[];
  offChecks?: OffCheck[];
  warnings?: { line: number; code: string; name: string; warn: string }[];
}
/** Period that ends on the 25th: the 26th of the month before → the 25th. */
function periodDates(end25: string) {
  const [y, m] = end25.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 2, 26));
  const end = new Date(Date.UTC(y, m - 1, 25));
  const out: string[] = [];
  for (let d = start; d <= end; d = new Date(d.getTime() + 86400000)) out.push(d.toISOString().slice(0, 10));
  return out;
}

/** Whole month at once (uploaded on the 25th): one row per employee per day. */
function UploadMonth() {
  const toast = useToast();
  const { restaurant } = useAuth();
  const kpiOn = useKpiOn();
  const [month, setMonth] = useState(monthKey(localDate()));
  const [file, setFile] = useState('');
  const [rows, setRows] = useState<SheetRow[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [prev, setPrev] = useState<MonthPreview | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState('');
  const [tabs, setTabs] = useState<{ list: string[]; file: File } | null>(null);
  const reset = () => { setRows(null); setErrors([]); setPrev(null); setSaved(false); setFile(''); };
  async function template() {
    setBusy('tpl');
    try {
      const r = await call<{ employees: { code: string; name: string }[] }>('attendanceTemplate', {});
      const dates = periodDates(`${month}-25`).filter((d) => d <= localDate());
      downloadCsv(`حضور-الشهر-${month}.csv`, toCsv([
        [`حضور من ${dates[0]} لحد ${dates[dates.length - 1]} — سطر لكل موظف في كل يوم. وقت الحضور زي 8:30 (فاضي = مجاش). الحالة: فاضية لو عادي، أو: إذن / أجازة / غياب`],
        ['الكود', 'الاسم', 'التاريخ', 'وقت الحضور', 'الحالة', 'ملاحظات'],
        ...r.employees.flatMap((e) => dates.map((d) => [e.code, e.name, d, '', '', ''])),
      ]));
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }
  async function pick(f: File, sheet?: string) {
    reset(); setFile(f.name); setBusy('read');
    try {
      const g = await readRowsWithFills(f, { month: Number(month.slice(5, 7)), sheet });
      setTabs(g.sheets && g.sheets.length > 1 ? { list: g.sheets, file: f } : null);
      if (g.sheet) setTab(g.sheet);
      const parsed = parseSheet(g.rows, { fills: g.fills, periodEnd: month, today: localDate() });
      const dated = parsed.rows.filter((r) => r.date);
      const errs = [...parsed.errors];
      if (parsed.rows.length && !dated.length) errs.unshift('الملف مفيهوش عمود "التاريخ". ملف الشهر لازم يكون فيه تاريخ كل يوم — نزّل نموذج الشهر واستخدمه، أو ارفع الملف ده من "رفع حضور يوم".');
      setErrors(errs);
      if (dated.length) {
        setRows(dated);
        setPrev(await call<MonthPreview>('uploadMonthAttendance', { rows: dated, dryRun: true, fileName: f.name }));
      }
    } catch (e) { setErrors([errorMessage(e)]); }
    setBusy(null);
  }
  async function save() {
    if (!rows) return;
    setBusy('save');
    try {
      const r = await call<MonthPreview>('uploadMonthAttendance', { rows, fileName: file });
      setPrev(r); setSaved(true);
      toast('ok', `اتحفظ ${r.saved} يوم حضور${r.skippedLocked ? ` (${r.skippedLocked} في شهر مقفول متحفظوش)` : ''}`);
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }
  return (
    <div className="space-y-4">
      <Card title="رفع ملف الحضور (كل 15 يوم أو آخر الشهر)" subtitle="ارفع ملف الإكسيل زي ما هو — حتى لو عليه باسورد أو فيه كذا شيت. الموقع بيوزّع الحضور والتأخير والغياب على كل موظف لوحده">
        <div className="grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
          <Field label="الشهر (بيخلص يوم 25)"><Input type="month" value={month} onChange={(e) => { setMonth(e.target.value); reset(); }} /></Field>
          <Field label="ملف حضور الشهر (Excel أو CSV)"><Input type="file" accept=".xlsx,.csv,.xls" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ''; }} /></Field>
          <Button variant="secondary" loading={busy === 'tpl'} onClick={template}><Download className="size-4" />نزّل نموذج الشهر</Button>
        </div>
        {tabs && <Field label="الشيت اللي اتقرا (غيّره لو مش ده)" className="mt-3 max-w-xs"><Select value={tab} onChange={(e) => { setTab(e.target.value); pick(tabs.file, e.target.value); }}>{tabs.list.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>}
        <ul className="mt-3 space-y-1 text-xs text-muted">
          <li>• <b>سطر لكل موظف في كل يوم</b>، والتاريخ زي 2026-11-03 أو 3/11/2026.</li>
          <li>• <b>وقت الحضور:</b> زي 8:30 أو 5:10 م. فاضي = مجاش.</li>
          <li>• <b>الحالة:</b> فاضية = عادي · إذن (تأخير أو غياب بإذن، مفيش خصم) · أجازة · غياب (بدون إذن).</li>
          {restaurant?.isSaada
            ? <li>• <b>أو بالألوان:</b> ملف فيه صف لكل موظف وعمود لكل يوم (26…25): <span className="font-bold text-crimson">أحمر = متأخر</span> · <span className="font-bold text-ok">أخضر فاتح = استأذن</span> · <b>OF = أجازة</b> · <b>أسود = غياب بدون إذن</b>. لو في الخانة وقت بيتحسب منه التأخير.</li>
            : <li>• <b>شيت البصمة عندك بالألوان؟</b> (لون للتأخير، لون للغياب، لون للإذن…) كلّمنا من «الدعم الفني» تحت، ونظبط الموقع يقرا ملفك بألوانك إنت.</li>}
          <li>• التأخير بيتحسب لوحده من ميعاد الوردية بعد دقايق السماح{kpiOn ? ' وبينزل من الـKPI' : ''}. الغياب بدون إذن بيتخصم من المرتب على طول. لو رفعت نفس الأيام تاني، بتتحدث.</li>
          <li>• الأسامي المختصرة في الملف (زي «محمد سعيد») بتتعرف لوحدها، ولو اسمين شبه بعض عمود الوظيفة بيفرق بينهم.</li>
        </ul>
        {busy === 'read' && <p className="mt-3 text-sm text-muted">بنقرا الملف…</p>}
        {errors.length > 0 && <div className="mt-3"><Alert tone="warn" title="ملاحظات على الملف">{errors.slice(0, 8).map((e) => <p key={e}>{e}</p>)}{errors.length > 8 && <p>و{errors.length - 8} ملاحظة كمان…</p>}</Alert></div>}
      </Card>
      {prev && (
        <Card title={saved ? 'اتحفظ ✅' : 'راجع قبل الحفظ'} subtitle={`${file} · من ${prev.from} لحد ${prev.to}`} actions={!saved && <Button loading={busy === 'save'} onClick={save} disabled={!prev.employees.length}><CheckCircle2 className="size-4" />تأكيد وحفظ</Button>}>
          <div className="mb-3 flex flex-wrap gap-2">{Object.entries(prev.counts).map(([k, v]) => <Badge key={k} tone={LABEL_TONE[k] ?? 'neutral'}>{k}: <span className="num">{v}</span></Badge>)}</div>
          <OffChecks checks={prev.offChecks} />
          <NameWarnings rows={prev.warnings} />
          {prev.problems.length > 0 && <div className="mb-3"><Alert tone="warn" title={`${prev.problems.length} سطر فيهم مشكلة ومش هيتحفظوا`}>{prev.problems.slice(0, 10).map((p) => <p key={p.line}>سطر {p.line}: {p.code} {p.name} {p.date} — {p.problem}</p>)}</Alert></div>}
          {prev.missing.length > 0 && <p className="mb-3 text-sm text-muted">موظفين مش موجودين في الملف ({prev.missing.length}): {prev.missing.slice(0, 15).map((m) => m.name).join('، ')}{prev.missing.length > 15 ? '…' : ''}</p>}
          <Table head={['الكود', 'الموظف', 'الأيام', 'حضور', 'تأخير بدون إذن', 'تأخير بإذن', 'أجازة', 'غياب بإذن', 'غياب بدون إذن']} empty={!prev.employees.length}>
            {prev.employees.map((e) => (
              <tr key={e.employeeId}>
                <td className="px-3 py-1.5 num">{e.code}</td><td className="px-3 py-1.5 font-semibold whitespace-nowrap">{e.name}</td>
                <td className="px-3 py-1.5 num">{e.days}</td><td className="px-3 py-1.5 num">{e.present}</td>
                <td className="px-3 py-1.5 num">{e.late ? <Badge tone="crimson">{e.late} ({e.lateMinutes} د)</Badge> : 0}</td>
                <td className="px-3 py-1.5 num">{e.lateExcused ? <Badge tone="green">{e.lateExcused}</Badge> : 0}</td><td className="px-3 py-1.5 num">{e.off}</td><td className="px-3 py-1.5 num">{e.absentExcused ? <Badge tone="green">{e.absentExcused}</Badge> : 0}</td>
                <td className="px-3 py-1.5 num">{e.absentUnexcused ? <Badge tone="black">{e.absentUnexcused}</Badge> : 0}</td>
              </tr>
            ))}
          </Table>
          {saved && <p className="mt-3 text-sm text-muted">الأيام اتسجلت في «السجلات» و«كشف الشهر»{kpiOn ? '، والـKPI هيتحسب منها لوحده' : ''}.</p>}
        </Card>
      )}
    </div>
  );
}

export function EditDay({ day, onClose }: { day: Day; onClose: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ time: day.firstIn ? day.firstIn.slice(11, 16) : '', status: statusOf(day), note: day.note ?? '' });
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} title={`${day.employeeName} — ${day.date}`} footer={<Button loading={busy} onClick={async () => { setBusy(true); try { await call('editAttendanceDay', { employeeId: day.employeeId, date: day.date, time: f.time || null, status: f.status, note: f.note }); toast('ok', 'اتعدّل'); onClose(); } catch (e) { toast('error', errorMessage(e)); } setBusy(false); }}>حفظ</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="وقت الحضور" hint="فاضي = مجاش"><Input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="الحالة"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as SheetStatus })}><option value="normal">عادي</option><option value="permission">إذن</option><option value="off">أجازة</option><option value="absent">غياب</option></Select></Field>
        <Field label="ملاحظات" className="sm:col-span-2"><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

/** Unexcused absence = automatic 3-day penalty; only the manager can lower it to a day or remove it. */
function PenaltyCell({ d, mgr }: { d: Day; mgr: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (d.status !== 'absent') return null;
  if (d.leaveId) return <span className="text-xs text-muted">📝 إذن: {d.leaveReason ?? 'إذن'}<br />من الأجازات أو خصم يوم</span>;
  if (d.excused) return <span className="text-xs text-muted">خصم يوم</span>;
  const p = absencePenaltyOf(d);
  const label = p === 0 ? 'من غير جزاء' : p === 1 ? 'جزاء يوم' : 'جزاء 3 أيام';
  if (!mgr) return <Badge tone={p ? 'crimson' : 'neutral'}>{label}</Badge>;
  return (
    <div className="flex flex-col gap-0.5">
      <Select className="h-8 w-32 text-xs" disabled={busy} value={String(p)} onChange={async (e) => { setBusy(true); try { await call('setAbsencePenalty', { dayId: d.id, days: Number(e.target.value) }); toast('ok', 'الجزاء اتعدّل'); } catch (er) { toast('error', errorMessage(er)); } setBusy(false); }}>
        <option value="3">جزاء 3 أيام</option><option value="1">جزاء يوم</option><option value="0">شيل الجزاء</option>
      </Select>
      {d.penaltyByName && <span className="text-[10px] text-muted">عدّله: {d.penaltyByName}</span>}
    </div>
  );
}

function Records() {
  const { can } = useAuth();
  const mgr = can('manager');
  const [month, setMonth] = useState(monthKey(localDate()));
  const [emp, setEmp] = useState('all');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const days = useCollection<Day>('attendanceDays', [where('month', '==', month)], `d${month}`);
  const [fix, setFix] = useState<Day | null>(null);
  const names = useMemo(() => Array.from(new Map(days.data.map((d) => [d.employeeId, d.employeeName])).entries()), [days.data]);
  const list = days.data.filter((d) => (emp === 'all' || d.employeeId === emp) && (!onlyIssues || d.status === 'absent' || d.lateMinutes > 0)).sort((a, b) => b.date.localeCompare(a.date) || a.employeeName.localeCompare(b.employeeName));
  return (
    <Card title={`سجلات ${monthLabel(month)}`} actions={<Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" />}>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Select className="max-w-xs" value={emp} onChange={(e) => setEmp(e.target.value)}><option value="all">كل الموظفين</option>{names.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} className="accent-[var(--teal)]" />التأخير والغياب بس</label>
      </div>
      <Table head={['التاريخ', 'الموظف', 'وقت الحضور', 'الحالة', 'الجزاء', 'ملاحظات', 'رفعه', '']} empty={!list.length}>
        {list.map((d) => { const [l, t] = dayLabel(d); return (
          <tr key={d.id}>
            <td className="px-3 py-2 num">{d.date}</td><td className="px-3 py-2 font-semibold">{d.employeeName}</td>
            <td className="px-3 py-2 num">{d.firstIn?.slice(11, 16) ?? '—'}</td>
            <td className="px-3 py-2"><Badge tone={t}>{l}</Badge></td>
            <td className="px-3 py-2"><PenaltyCell d={d} mgr={mgr} /></td>
            <td className="px-3 py-2 text-xs text-muted">{d.note ?? ''}</td>
            <td className="px-3 py-2 text-xs text-muted">{d.uploadedByName ?? ''}</td>
            <td className="px-3 py-2"><Button size="sm" variant="ghost" title="تعديل" onClick={() => setFix(d)}><Pencil className="size-4" /></Button></td>
          </tr>
        ); })}
      </Table>
      {fix && <EditDay day={fix} onClose={() => setFix(null)} />}
    </Card>
  );
}

function Shifts() {
  const toast = useToast();
  const shifts = useShifts();
  const { multi, current } = useBranch();
  const [edit, setEdit] = useState<Partial<ShiftDef> | null>(null);
  return (
    <Card title="الورديات" actions={<Button size="sm" onClick={() => setEdit({ nameAr: '', start: '09:00', end: '17:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 30, overtimeAfterMinutes: 15 })}><Plus className="size-4" />وردية</Button>}>
      <Alert tone="info">الوردية التي تنتهي قبل بدايتها (مثل 18:00–02:00) تُعامل تلقائيًا كوردية ليلية ممتدة لليوم التالي. قيم السماح قابلة للتعديل وشفافة في الحساب.</Alert>
      {multi && <p className="mt-2 text-sm text-muted">{current && current.id !== MAIN_BRANCH ? `المواعيد دي بتاعة ${current.nameAr} بس: أي تعديل هنا مش بيغيّر حاجة في باقي الفروع.` : 'المواعيد دي بتاعة الفرع الرئيسي. عشان تظبط مواعيد فرع تاني، اختاره من فوق.'}</p>}
      <div className="mt-3"><Table head={['الاسم', 'البداية', 'النهاية', 'سماح التأخير', 'سماح الانصراف', 'الاستراحة', 'إضافي بعد', '']} empty={!shifts.data.length}>
        {shifts.data.map((s) => <tr key={s.id}><td className="px-3 py-2 font-semibold">{s.nameAr}</td><td className="px-3 py-2 num">{s.start}</td><td className="px-3 py-2 num">{s.end}{s.end <= s.start && ' 🌙'}</td><td className="px-3 py-2 num">{s.graceMinutes} د</td><td className="px-3 py-2 num">{s.earlyLeaveGraceMinutes} د</td><td className="px-3 py-2 num">{s.breakMinutes} د</td><td className="px-3 py-2 num">{s.overtimeAfterMinutes} د</td><td className="px-3 py-2"><Button size="sm" variant="ghost" onClick={() => setEdit(s)}><Pencil className="size-4" /></Button></td></tr>)}
      </Table></div>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title="وردية" footer={<Button onClick={async () => { try { await call('upsertShift', { shift: edit }); toast('ok', 'تم الحفظ'); setEdit(null); } catch (e) { toast('error', errorMessage(e)); } }}>حفظ</Button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="الاسم" className="sm:col-span-2"><Input value={edit.nameAr} onChange={(e) => setEdit({ ...edit, nameAr: e.target.value })} /></Field>
            <Field label="البداية"><Input type="time" value={edit.start} onChange={(e) => setEdit({ ...edit, start: e.target.value })} /></Field>
            <Field label="النهاية"><Input type="time" value={edit.end} onChange={(e) => setEdit({ ...edit, end: e.target.value })} /></Field>
            {([['graceMinutes', 'سماح التأخير (د)'], ['earlyLeaveGraceMinutes', 'سماح الانصراف المبكر (د)'], ['breakMinutes', 'الاستراحة (د)'], ['overtimeAfterMinutes', 'الإضافي بعد (د)']] as const).map(([k, l]) => <Field key={k} label={l}><Input type="number" min={0} value={edit[k] ?? 0} onChange={(e) => setEdit({ ...edit, [k]: Number(e.target.value) })} /></Field>)}
          </div>
        </Modal>
      )}
    </Card>
  );
}

/** Monthly sheet: each employee with days attended / days off, and the KPI that is computed automatically from it. */
function Sheet() {
  const brand = useBrand();
  const [month, setMonth] = useState(monthKey(localDate()));
  const emps = useCollection<EmployeeDoc>('employees', [], 'sheet-e');
  const { inBranch } = useBranch();
  const days = useCollection<Day>('attendanceDays', [where('month', '==', month)], `sheet-d${month}`);
  const kpis = useCollection<MonthlyKpiDoc>('monthlyKPI', [where('month', '==', month)], `sheet-k${month}`);
  const cfg = useKpiConfig();
  const kpiOn = useKpiOn();
  const allow = cfg.attendance.monthlyOffDays;
  const head = ['الكود', 'الموظف', 'الوظيفة', 'أيام الحضور', 'أيام التأخير', 'تأخير بإذن', `الأجازات (من ${allow})`, 'أجازات مش مأخوذة (بتتحسب في المرتب)', 'غياب بإذن', 'غياب بدون إذن', ...(kpiOn ? ['KPI من 100', 'التقدير'] : [])];
  const rows = emps.data.filter(inBranch).filter((e) => e.accessRole !== 'gm' && e.status !== 'suspended').map((e) => {
    const ds = days.data.filter((d) => d.employeeId === e.id);
    const s = summarizeMonth(ds, allow);
    const k = kpis.data.find((x) => x.employeeId === e.id);
    return [e.employeeCode, e.fullName, positionById(e.positionId)?.titleAr ?? '', s.presentDays, s.lateArrivals, ds.filter((d) => d.lateMinutes > 0 && d.excused).length, s.offDays, s.offUnused, ds.filter((d) => d.status === 'absent' && d.excused).length, s.unexcusedAbsences, ...(kpiOn ? [k ? k.result.total : '—', k ? k.result.gradeAr : 'لسه بيتحسب'] : [])];
  });
  const exportFile = () => downloadCsv(`كشف-الحضور-${month}.csv`, toCsv([[`كشف الحضور والأجازات — ${monthLabel(month)}`], [brand.full], [], head, ...rows]));
  return (
    <Card title={`كشف ${monthLabel(month)}`} subtitle={`لكل موظف ${allow} أيام أجازة في الشهر (يوم كل أسبوع)، واللي مياخدهاش بتتحسبله في المرتب.${kpiOn ? ' الـKPI بيتحسب لوحده كل يوم الصبح.' : ''}`} actions={<><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" /><Button onClick={exportFile} disabled={!rows.length}><FileSpreadsheet className="size-4" />تصدير Excel</Button></>}>
      <Table head={head} empty={!rows.length}>
        {rows.map((r) => <tr key={String(r[0]) + r[1]}>{r.map((c, j) => <td key={j} className={`px-3 py-2 num whitespace-nowrap ${j === 1 ? 'font-semibold' : ''}`}>{c}</td>)}</tr>)}
      </Table>
    </Card>
  );
}

export default function Attendance() {
  const { can } = useAuth();
  const mgr = can('manager');
  const kpiOn = useKpiOn();
  const { canUploadAttendance: canUpload, canViewAttendance: canView } = useDuties();
  const [tab, setTab] = useState<'upload' | 'month' | 'sheet' | 'records' | 'leaves' | 'shifts'>(canUpload ? 'upload' : 'records');
  const tabs = [...(canUpload ? [{ id: 'upload' as const, label: 'رفع حضور اليوم' }, { id: 'month' as const, label: 'رفع حضور الشهر' }] : []), ...(mgr ? [{ id: 'sheet' as const, label: 'كشف الشهر (Excel)' }] : []), ...(canView ? [{ id: 'records' as const, label: 'السجلات' }] : []), ...(mgr ? [{ id: 'leaves' as const, label: 'أذونات الغياب' }, { id: 'shifts' as const, label: 'الورديات' }] : [])];
  if (!canUpload && !canView) return <div><PageHeader title="الحضور" icon={<CalendarCheck className="size-6" />} /><Alert tone="info">حضور الموظفين مع المسؤولين اللي المدير العام عيّنهم بس. حضورك إنت بيظهر في «فلوسي» وفي إشعاراتك.</Alert></div>;
  return (
    <div>
      <PageHeader title="الحضور" subtitle={`المشرف بيرفع ملف حضور كل يوم، والموقع بيحسب التأخير والغياب والأجازات${kpiOn ? ' والـKPI' : ''} لوحده`} icon={<CalendarCheck className="size-6" />} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'upload' && canUpload && <UploadDay />}
      {tab === 'month' && canUpload && <UploadMonth />}
      {tab === 'sheet' && mgr && <Sheet />}
      {tab === 'records' && canView && <Records />}
      {tab === 'leaves' && mgr && <div className="mt-4"><LeavePermits /></div>}
      {tab === 'shifts' && mgr && <Shifts />}
    </div>
  );
}
