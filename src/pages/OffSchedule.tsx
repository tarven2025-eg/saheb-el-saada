import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Camera, FileSpreadsheet, CheckCircle2, FileUp } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { readRowsWithFills } from '@/lib/sheetFile';
import { Alert, Badge, Button, Card, Empty, Field, Input, PageHeader, Spinner, useToast } from '@/components/ui';
import { localDate } from '@shared/dates';
import { addDays } from '@shared/srs';
import { parseOffSchedule, saturdayOf, weekDates, type OffRow } from '@shared/offSchedule';
import { SECTIONS, type SectionId } from '@shared/sections';
import { SectionChips, fileToUpload, useUploadSection } from '@/lib/sectionUpload';

type Emp = { id: string; name: string; code: string; position: string; dates: string[]; sheetName: string };
type Preview = { weekStart: string; weekEnd: string; section: SectionId | null; employees: Emp[]; problems: { name: string; problem: string; block?: boolean }[]; blocked: number; noOff: { id: string; name: string; code: string }[]; saved: number };
type Saved = { weekStart: string; section: SectionId | null; whole: boolean; mine: SectionId[]; sectionsOn: boolean; upload: { byName: string; employees: number; fileName: string } | null; rows: { employeeId: string; name: string; dates: string[] }[] };

const DAY_AR = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const dayAr = (d: string) => `${DAY_AR[new Date(`${d}T12:00:00Z`).getUTCDay()]} ${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
/** From Thursday on, the table being prepared is next week's. */
const defaultWeek = () => { const t = localDate(); const s = saturdayOf(t); return new Date(`${t}T12:00:00Z`).getUTCDay() >= 4 && new Date(`${t}T12:00:00Z`).getUTCDay() < 6 ? addDays(s, 7) : s; };

/**
 * The weekly off-days table. Each section's uploader (its manager, or the person the GM named) uploads that section's
 * table; the GM can upload any section or the whole restaurant. Names from another section, or not on the site, stop the save.
 */
export default function OffSchedule() {
  const toast = useToast();
  const [week, setWeek] = useState(defaultWeek);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [err, setErr] = useState('');
  const [denied, setDenied] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [rows, setRows] = useState<OffRow[] | null>(null);
  const [file, setFile] = useState('');
  const [prev, setPrev] = useState<Preview | null>(null);
  const { section: want, setSection } = useUploadSection();
  const sec = want || undefined;

  const load = useCallback(() => { setSaved(null); call<Saved>('listOffSchedule', { weekStart: week, section: sec }).then(setSaved).catch((e) => (String((e as { code?: string })?.code).includes('permission-denied') ? setDenied : setErr)(errorMessage(e))); }, [week, sec]);
  useEffect(load, [load]);
  const reset = () => { setRows(null); setPrev(null); setErr(''); };

  const preview = async (r: OffRow[], name: string) => {
    setRows(r); setFile(name);
    setPrev(await call<Preview>('saveOffSchedule', { weekStart: week, rows: r, dryRun: true, fileName: name, section: sec }));
  };
  const onExcel = async (f?: File | null) => {
    if (!f) return;
    reset(); setBusy('read');
    try {
      const g = await readRowsWithFills(f, { month: Number(week.slice(5, 7)) });
      const p = parseOffSchedule(g.rows, week);
      if (!p.rows.length) throw new Error(p.errors[0] ?? 'مقدرناش نقرا الجدول');
      await preview(p.rows, f.name);
    } catch (e) { setErr(errorMessage(e)); }
    setBusy(null);
  };
  const onPhoto = async (f?: File | null) => {
    if (!f) return;
    reset(); setBusy('read');
    try { const r = await call<{ rows: OffRow[] }>('readOffSchedulePhoto', { weekStart: week, image: await fileToUpload(f), section: sec }); await preview(r.rows, f.name); }
    catch (e) { setErr(errorMessage(e)); }
    setBusy(null);
  };
  const save = async () => {
    if (!rows) return;
    setBusy('save');
    try {
      const r = await call<Preview>('saveOffSchedule', { weekStart: week, rows, fileName: file, section: sec });
      toast('ok', `اتوزعت الإجازات على ${r.employees.length} موظف ووصلهم إشعار`);
      reset(); load();
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  };

  const days = weekDates(week);
  const cur = saved?.section ?? null;
  const secName = cur ? SECTIONS[cur].ar : null;
  if (denied) return (
    <div className="space-y-5">
      <PageHeader title="جدول الإجازات" icon={<CalendarDays className="size-6" />} />
      <Alert tone="warn">{denied}</Alert>
    </div>
  );
  return (
    <div className="space-y-5">
      <PageHeader title={secName ? `جدول إجازات ${secName}` : 'جدول الإجازات'} icon={<CalendarDays className="size-6" />} subtitle="ارفع جدول الأسبوع — الموقع بيعرف كل موظف وبيبعتله يوم أجازته على طول" />
      {saved && saved.sectionsOn && <SectionChips whole={saved.whole} mine={saved.mine} value={want || (saved.whole ? '' : saved.mine[0])} onChange={(v) => { setSection(v); reset(); }} />}
      <Card>
        <div className="grid gap-3 sm:grid-cols-[220px_1fr] sm:items-end">
          <Field label="الأسبوع بيبدأ يوم (السبت)"><Input type="date" value={week} onChange={(e) => { if (e.target.value) { setWeek(saturdayOf(e.target.value)); reset(); } }} /></Field>
          <p className="text-sm text-muted">من {dayAr(days[0])} لحد {dayAr(days[6])}</p>
        </div>
        {secName && <p className="mt-3 text-sm">بترفع جدول <b>{secName}</b> بس — لو فيه اسم من قسم تاني أو مش متسجل في الموقع، الموقع هيوقف ويقولك.</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-gold/60 p-6 text-center">
            <FileSpreadsheet className="size-9 text-gold" /><span className="font-bold">ارفع ملف الإكسيل</span><span className="text-xs text-muted">حتى لو عليه باسورد</span>
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { onExcel(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line p-6 text-center">
            <Camera className="size-9 text-teal" /><span className="font-bold">أو صوّر الجدول</span><span className="text-xs text-muted">صورة واضحة في نور كويس</span>
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line p-6 text-center">
            <FileUp className="size-9 text-teal" /><span className="font-bold">أو ارفع PDF / صورة</span><span className="text-xs text-muted">من الموبايل أو الكمبيوتر</span>
            <input type="file" accept="application/pdf,.pdf,image/*" className="hidden" onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
        <ul className="mt-3 space-y-1 text-xs text-muted">
          <li>• الجدول ممكن يكون: أيام الأسبوع فوق (السبت … الجمعة) والأسامي تحت اليوم بتاع أجازتهم، أو عمود للاسم وقدام كل اسم OFF / أجازة تحت اليوم، أو عمود «يوم الأجازة».</li>
          <li>• كل موظف ليه 4 أيام أجازة في الشهر. اللي مبياخدهاش بتنزله فلوس زيادة، واللي يكمّل الشهر من غير ولا يوم أجازة بياخد يوم زيادة مكافأة.</li>
        </ul>
        {busy === 'read' && <div className="mt-3"><Spinner label="بنقرا الجدول…" /></div>}
        {err && <div className="mt-3"><Alert tone="error">{err}</Alert></div>}
      </Card>

      {prev && (
        <Card title="راجع قبل ما توزّع" subtitle={`${file} · ${prev.employees.length} موظف`} actions={<Button loading={busy === 'save'} onClick={save} disabled={!prev.employees.length || prev.blocked > 0}><CheckCircle2 className="size-4" />وزّع الإجازات</Button>}>
          {prev.blocked > 0 && <div className="mb-3"><Alert tone="error" title={`وقفنا: ${prev.blocked} اسم لازم يتصلّح الأول`}>{prev.problems.filter((p) => p.block).map((p, i) => <p key={i}>«{p.name}» — {p.problem}</p>)}<p className="mt-1 font-semibold">صلّح الجدول (أو اطلب من المدير العام يحط الشخص في القسم الصح) وارفعه تاني.</p></Alert></div>}
          {prev.problems.some((p) => !p.block) && <div className="mb-3"><Alert tone="warn" title={`${prev.problems.filter((p) => !p.block).length} اسم مش هيتسجل`}>{prev.problems.filter((p) => !p.block).slice(0, 15).map((p, i) => <p key={i}>{p.name} — {p.problem}</p>)}</Alert></div>}
          <ul className="divide-y divide-line">
            {prev.employees.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{e.name}</b> <span className="text-xs text-muted">{e.position}{e.sheetName !== e.name ? ` · مكتوب «${e.sheetName}»` : ''}</span></span>
                <span className="flex flex-wrap gap-1">{e.dates.map((d) => <Badge key={d} tone="gold">{dayAr(d)}</Badge>)}</span>
              </li>
            ))}
          </ul>
          {prev.noOff.length > 0 && (prev.section
            ? <div className="mt-3"><Alert tone="warn" title={`${prev.noOff.length} من ${SECTIONS[prev.section].ar} مش في الجدول`}>{prev.noOff.map((m) => m.name).join('، ')} — اتأكد إنهم مش واخدين أجازة الأسبوع ده.</Alert></div>
            : <p className="mt-3 text-xs text-muted">مش في الجدول ({prev.noOff.length}): {prev.noOff.slice(0, 20).map((m) => m.name).join('، ')}{prev.noOff.length > 20 ? '…' : ''}</p>)}
        </Card>
      )}

      <Card title={secName ? `إجازات ${secName} المتسجلة للأسبوع ده` : 'الإجازات المتسجلة للأسبوع ده'} subtitle={saved?.upload ? `رفعها ${saved.upload.byName} · ${saved.upload.employees} موظف` : undefined}>
        {!saved ? <Spinner /> : !saved.rows.length ? <Empty title={secName ? `لسه جدول ${secName} للأسبوع ده مترفعش` : 'لسه مفيش جدول للأسبوع ده'} /> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {days.map((d) => {
              const off = saved.rows.filter((r) => r.dates.includes(d));
              return (
                <div key={d} className="rounded-xl bg-surface-2 p-3">
                  <p className="mb-1 font-bold">{dayAr(d)} <span className="num text-xs text-muted">({off.length})</span></p>
                  {off.length ? <p className="text-sm leading-7">{off.map((r) => r.name).join('، ')}</p> : <p className="text-xs text-muted">—</p>}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
