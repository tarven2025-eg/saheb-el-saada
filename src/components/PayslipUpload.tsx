import { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, Upload, Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { readRows, downloadCsv } from '@/lib/sheetFile';
import { Alert, Badge, Button, Card, Select, Spinner, cx, useToast } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { localDate, monthKey } from '@shared/dates';
import { parsePayslipSheet, COL_KIND_AR, type ColKind, type ParsedPayslips } from '@shared/payslip';
import { toCsv } from '@shared/csv';

type Row = { line: number; name: string; code: string; employeeId: string | null; employeeName: string | null; net: number; base: number | null; problem: string | null; warn?: string };
type Res = { rows: Row[]; missing: { id: string; name: string }[]; employees: { id: string; name: string; position: string }[]; saved: number; previous: { count: number; byName: string; atMs: number } | null };

const prevMonth = (m: string) => { const [y, mm] = m.split('-').map(Number); const d = new Date(y, mm - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const KIND_TONE: Record<ColKind, 'teal' | 'crimson' | 'gold' | 'neutral'> = { base: 'neutral', add: 'teal', deduct: 'crimson', total: 'neutral', net: 'gold' };

/** GM: upload the month's salary file → each employee gets his payslip in "فلوسي". */
export function PayslipUpload() {
  const toast = useToast();
  const cur = monthKey(localDate());
  const [month, setMonth] = useState(cur);
  const [file, setFile] = useState<{ name: string; parsed: ParsedPayslips } | null>(null);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [setBase, setSetBase] = useState(true);
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const payload = (dryRun: boolean) => file && ({ month, columns: file.parsed.columns, rows: file.parsed.rows, assign, setBase: setBase && file.parsed.columns.some((c) => c.kind === 'base'), dryRun, fileName: file.name });

  // Preview again whenever the month, a column type or a manual match changes.
  useEffect(() => {
    if (!file || file.parsed.errors.length) return;
    let live = true;
    setBusy(true); setErr('');
    call<Res>('uploadPayslips', payload(true)).then((r) => live && setRes(r)).catch((e) => live && setErr(errorMessage(e))).finally(() => live && setBusy(false));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, month, assign]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr(''); setRes(null); setDone(null); setAssign({});
    try { const parsed = parsePayslipSheet(await readRows(f)); setFile({ name: f.name, parsed }); if (parsed.errors.length) setErr(parsed.errors.join(' ')); }
    catch (e) { setErr(errorMessage(e)); setFile(null); }
    if (input.current) input.current.value = '';
  };
  const setKind = (i: number, kind: ColKind) => file && setFile({ ...file, parsed: { ...file.parsed, columns: file.parsed.columns.map((c, k) => (k === i ? { ...c, kind } : c)) } });
  const send = async () => {
    setBusy(true); setErr('');
    try { const r = await call<Res>('uploadPayslips', payload(false)); setRes(r); setDone(r.saved); toast('ok', `اتوزع على ${r.saved} موظف ✔`); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  };
  const template = () => downloadCsv('شكل-ملف-المرتبات.csv', toCsv([['الكود', 'الاسم', 'الوظيفة', 'الأساسي', 'حافز', 'بدلات', 'خصومات', 'سلف', 'الصافي'], ['101', 'أحمد محمد علي', 'ويتر', 5000, 600, 300, 200, 500, 5200]]));

  const ok = res?.rows.filter((r) => r.employeeId) ?? [];
  const bad = res?.rows.filter((r) => !r.employeeId && r.problem !== 'اتشال (مش هيتوزع)') ?? [];
  const hasBase = !!file?.parsed.columns.some((c) => c.kind === 'base');

  return (
    <div className="space-y-4">
      <Card title="رفع ملف المرتبات" subtitle="ارفع ملف المرتبات بتاع الشهر (Excel أو CSV) — الموقع بيطابق كل سطر بالموظف، وكل واحد بيشوف قسيمة مرتبه بس في «فلوسي». محدش بيشوف مرتب زميله.">
        <p className="mb-2 text-sm font-bold">مرتب شهر:</p>
        <div className="flex flex-wrap gap-2">
          {[cur, prevMonth(cur), prevMonth(prevMonth(cur))].map((m) => <button key={m} onClick={() => { setMonth(m); setDone(null); }} className={cx('rounded-full border px-3 py-1 text-sm font-semibold', m === month ? 'border-teal bg-teal-soft text-teal' : 'border-line')}>{monthLabel(m)}</button>)}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input ref={input} type="file" accept=".xlsx,.csv,.txt,.xls" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <Button onClick={() => input.current?.click()}><FileSpreadsheet className="size-4" /> اختار ملف المرتبات</Button>
          <Button variant="ghost" size="sm" onClick={template}><Download className="size-4" /> شكل ملف جاهز</Button>
        </div>
        <p className="mt-2 text-xs text-muted">أي شكل ملف ينفع: لازم عمود «الاسم» (والكود أحسن)، وكل عمود فيه أرقام بيبقى سطر في القسيمة. الأعمدة اللي فيها «خصم/سلف/جزاء/تأمين» بتتحسب خصم، و«الصافي» هو اللي بيظهر للموظف.</p>
      </Card>

      {err && <Alert tone="error">{err}</Alert>}

      {file && !file.parsed.errors.length && (
        <Card title={`الملف: ${file.name}`} subtitle={`${file.parsed.rows.length} سطر — اتأكد إن نوع كل عمود صح (دوس عليه تغيّره)`}>
          <div className="flex flex-wrap gap-2">
            {file.parsed.columns.map((c, i) => (
              <label key={i} className="flex items-center gap-1.5 rounded-xl border border-line px-2 py-1 text-xs">
                <span className="font-bold">{c.label}</span>
                <select value={c.kind} onChange={(e) => setKind(i, e.target.value as ColKind)} className="rounded-lg bg-surface-2 px-1 py-0.5 text-xs" aria-label={`نوع عمود ${c.label}`}>
                  {(Object.keys(COL_KIND_AR) as ColKind[]).map((k) => <option key={k} value={k}>{COL_KIND_AR[k]}</option>)}
                </select>
                <Badge tone={KIND_TONE[c.kind]}>{COL_KIND_AR[c.kind]}</Badge>
              </label>
            ))}
          </div>
          {hasBase && (
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input type="checkbox" checked={setBase} onChange={(e) => setSetBase(e.target.checked)} className="mt-1" />
              <span><b>ثبّت «الأساسي» كمرتب كل موظف في الموقع</b><span className="block text-xs text-muted">عشان حساب «فلوسي» والحافز يمشي عليه — والموظف مش محتاج يكتب مرتبه بنفسه.</span></span>
            </label>
          )}
        </Card>
      )}

      {busy && !res && <Spinner />}
      {res && file && (
        <>
          {res.previous && done == null && <Alert tone="info">مرتب {monthLabel(month)} اترفع قبل كده ({res.previous.count} موظف — {res.previous.byName}). الرفع تاني بيحدّث القسايم.</Alert>}
          {done != null && <Alert tone="ok"><CheckCircle2 className="inline size-4" /> اتوزع على {done} موظف — كل واحد وصله إشعار وقسيمته في «فلوسي».</Alert>}
          <div className="grid grid-cols-3 gap-3">
            <Card><p className="text-xs text-muted">اتطابقوا</p><p className="num text-2xl font-extrabold text-teal">{ok.length}</p></Card>
            <Card><p className="text-xs text-muted">محتاجين تختارهم</p><p className={cx('num text-2xl font-extrabold', bad.length ? 'text-crimson' : '')}>{bad.length}</p></Card>
            <Card><p className="text-xs text-muted">إجمالي الصافي</p><p className="num text-xl font-extrabold">{fmtNum(ok.reduce((s, r) => s + r.net, 0))}</p></Card>
          </div>
          <Card title="المطابقة" subtitle="لو اسم ماتطابقش أو اتطابق غلط، اختار الموظف الصح من القايمة.">
            <ul className="divide-y divide-line">
              {res.rows.map((r) => (
                <li key={r.line} className="flex flex-wrap items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.name || '—'} {r.code && <span className="num text-xs text-muted">({r.code})</span>}</p>
                    {r.problem ? <p className="flex items-center gap-1 text-xs text-crimson"><AlertTriangle className="size-3" /> {r.problem}</p> : <p className="text-xs text-teal">← {r.employeeName}</p>}
                    {r.warn && <p className="flex items-center gap-1 text-xs font-semibold text-gold"><AlertTriangle className="size-3" /> الاسم في الملف مش اسمه — اتأكد إنه هو</p>}
                  </div>
                  <span className="num w-20 text-end font-bold">{fmtNum(r.net)}</span>
                  <Select value={assign[String(r.line)] ?? (r.employeeId ?? '')} onChange={(e) => setAssign({ ...assign, [String(r.line)]: e.target.value })} className="w-full sm:w-56" aria-label={`الموظف لسطر ${r.name}`}>
                    <option value="">— مش هيتوزع —</option>
                    {res.employees.map((e) => <option key={e.id} value={e.id}>{e.name}{e.position ? ` · ${e.position}` : ''}</option>)}
                  </Select>
                </li>
              ))}
            </ul>
          </Card>
          {res.missing.length > 0 && (
            <details className="rounded-2xl border border-line p-3 text-sm">
              <summary className="cursor-pointer font-bold">{res.missing.length} موظف على الموقع مش في الملف</summary>
              <p className="mt-2 text-xs text-muted">{res.missing.map((m) => m.name).join('، ')}</p>
            </details>
          )}
          <Button onClick={send} loading={busy} disabled={!ok.length}><Upload className="size-4" /> وزّع على {ok.length} موظف</Button>
        </>
      )}
    </div>
  );
}
