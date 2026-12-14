import { useCallback, useEffect, useState } from 'react';
import { HandCoins, Camera, CheckCircle2, AlertTriangle, FileUp, Ban } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Button, Card, Empty, Input, PageHeader, Select, Spinner, cx, useToast } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { SECTIONS, type SectionId } from '@shared/sections';
import { SectionChips, fileToUpload, useUploadSection } from '@/lib/sectionUpload';

type Saved = { id: string; employeeId: string; name: string; position: string; amount: number; reasonAr: string };
type ReadRow = { nameRead: string; amount: number; employeeId: string | null; sure: boolean; candidates: string[]; problem?: string | null };
type Opt = { id: string; name: string; position: string };
type State = { month: string; canUpload: boolean; rows: Saved[]; section: SectionId | null; whole: boolean; mine: SectionId[]; sectionsOn: boolean; none: boolean };

/**
 * The advances sheet, on the 15th. Each section's uploader uploads that section's sheet (the GM / control desk can
 * still upload the whole restaurant). A name from another section, or not on the site, has to be fixed before saving.
 */
export default function Advances() {
  const toast = useToast();
  const [state, setState] = useState<State | null>(null);
  const [err, setErr] = useState('');
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState<{ rows: ReadRow[]; options: Opt[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const { section: want, setSection } = useUploadSection();
  const sec = want || undefined;

  const load = useCallback(() => { setState(null); call<State>('listAdvances', { section: sec }).then(setState).catch((e) => setErr(errorMessage(e))); }, [sec]);
  useEffect(load, [load]);

  const onFile = async (f?: File | null) => {
    if (!f) return;
    setReading(true); setErr(''); setRead(null);
    try { setRead(await call<{ rows: ReadRow[]; options: Opt[] }>('readAdvancesSheet', { image: await fileToUpload(f), section: sec })); }
    catch (e) { setErr(errorMessage(e)); } finally { setReading(false); }
  };
  const setRow = (i: number, p: Partial<ReadRow>) => setRead((r) => r && { ...r, rows: r.rows.map((x, j) => (j === i ? { ...x, ...p, sure: true, problem: null } : x)) });
  const save = async () => {
    if (!read) return;
    setSaving(true);
    try {
      const r = await call<{ saved: number; total: number }>('saveAdvances', { section: sec, rows: read.rows.filter((x) => x.employeeId).map((x) => ({ employeeId: x.employeeId, amount: x.amount, nameRead: x.nameRead })) });
      toast('ok', `اتسجلت ${r.saved} سلفة — الإجمالي ${fmtNum(r.total)} جنيه`);
      setRead(null); load();
    } catch (e) { toast('error', errorMessage(e)); } finally { setSaving(false); }
  };
  const none = async () => {
    setSaving(true);
    try { await call('markNoAdvances', { section: sec ?? state?.section ?? undefined }); toast('ok', 'تمام — اتسجل إن مفيش سلف الشهر ده'); load(); }
    catch (e) { toast('error', errorMessage(e)); } finally { setSaving(false); }
  };

  const total = state?.rows.reduce((s, r) => s + r.amount, 0) ?? 0;
  const ready = read?.rows.filter((x) => x.employeeId).length ?? 0;
  const blocked = read?.rows.filter((x) => x.problem).length ?? 0;
  const secName = state?.section ? SECTIONS[state.section].ar : null;
  return (
    <div className="space-y-5">
      <PageHeader title={secName ? `سلف ${secName}` : 'ورقة السلف'} icon={<HandCoins className="size-6" />} subtitle="ارفع ورقة سلف يوم 15 (صورة أو PDF) — الموقع بيقرا الأسامي والمبالغ ويخصمها من المرتبات على طول" />
      {err && <Alert tone={state ? 'error' : 'warn'}>{err}</Alert>}
      {!state ? (err ? null : <Spinner />) : (
        <>
          {state.sectionsOn && <SectionChips whole={state.whole} mine={state.mine} value={want || (state.whole ? '' : state.mine[0])} onChange={(v) => { setSection(v); setRead(null); }} />}
          {!state.canUpload && <Alert tone="warn">رفع ورقة السلف بيبقى يوم 15 في الشهر بس.</Alert>}
          {state.none && <Alert tone="ok">اتسجل إن {secName ?? 'المطعم'} مفيهوش سلف الشهر ده.</Alert>}
          {state.canUpload && !read && (
            <Card>
              {secName && <p className="mb-3 text-sm">بترفع سلف <b>{secName}</b> بس — لو فيه اسم من قسم تاني أو مش متسجل، الموقع هيوقف ويقولك.</p>}
              <div className={cx('grid gap-3 sm:grid-cols-2', reading && 'pointer-events-none opacity-60')}>
                <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-gold/60 p-8 text-center">
                  {reading ? <Spinner label="بنقرا الورقة…" /> : <><Camera className="size-10 text-gold" /><span className="text-lg font-bold">صوّر ورقة السلف</span><span className="text-sm text-muted">في نور كويس ومن غير ميل</span></>}
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line p-8 text-center">
                  <FileUp className="size-10 text-teal" /><span className="text-lg font-bold">أو ارفع PDF / صورة</span><span className="text-sm text-muted">من الموبايل أو الكمبيوتر</span>
                  <input type="file" accept="application/pdf,.pdf,image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                {!!state.rows.length ? <p className="text-xs text-muted">رفع ورقة جديدة بيبدّل ورقة {secName ?? 'المطعم'} اللي اترفعت الشهر ده.</p> : <span />}
                {state.section && !state.rows.length && !state.none && <Button variant="ghost" loading={saving} onClick={none}><Ban className="size-4" />مفيش سلف الشهر ده</Button>}
              </div>
            </Card>
          )}
          {read && (
            <Card title="راجع قبل ما تسجّل" subtitle="اتأكد من كل اسم والمبلغ قصاده.">
              {blocked > 0 && <div className="mb-3"><Alert tone="error" title={`وقفنا: ${blocked} اسم لازم يتصلّح الأول`}>{read.rows.filter((x) => x.problem).map((x, i) => <p key={i}>«{x.nameRead}» — {x.problem}</p>)}<p className="mt-1 font-semibold">اختار الشخص الصح من القايمة، أو «شيله» لو مش من القسم.</p></Alert></div>}
              <ul className="divide-y divide-line">
                {read.rows.map((x, i) => (
                  <li key={i} className={cx('grid gap-2 py-2.5 sm:grid-cols-[1fr_1.4fr_7rem] sm:items-center', x.problem && 'rounded-lg bg-crimson-soft px-2')}>
                    <p className="flex items-center gap-1.5 font-semibold">{x.employeeId && x.sure ? <CheckCircle2 className="size-4 shrink-0 text-teal" /> : <AlertTriangle className={cx('size-4 shrink-0', x.problem ? 'text-crimson' : 'text-gold')} />}<span>مكتوب: {x.nameRead}</span>{x.problem && <button type="button" className="ms-auto rounded-full border border-crimson/40 px-2 text-xs text-crimson" onClick={() => setRow(i, { employeeId: null })}>شيله</button>}</p>
                    <Select value={x.employeeId ?? ''} onChange={(e) => setRow(i, { employeeId: e.target.value || null })}>
                      <option value="">— شيله (مش هيتسجل) —</option>
                      {[...x.candidates.map((id) => read.options.find((o) => o.id === id)!).filter(Boolean), ...read.options.filter((o) => !x.candidates.includes(o.id))].map((o) => <option key={o.id} value={o.id}>{o.name} — {o.position}</option>)}
                    </Select>
                    <Input type="number" inputMode="numeric" value={x.amount} onChange={(e) => setRow(i, { amount: Math.round(Number(e.target.value)) || 0 })} />
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button onClick={save} loading={saving} disabled={!ready || blocked > 0}>سجّل {ready} سلفة واخصمها</Button>
                <Button variant="ghost" onClick={() => setRead(null)}>إلغاء</Button>
              </div>
            </Card>
          )}
          <Card title={`سلف ${secName ? `${secName} — ` : ''}${monthLabel(state.month)}`} subtitle={state.rows.length ? `${state.rows.length} موظف — الإجمالي ${fmtNum(total)} جنيه` : undefined}>
            {!state.rows.length ? <Empty title="لسه مفيش سلف متسجلة الشهر ده" /> : (
              <ul className="divide-y divide-line">
                {state.rows.map((r) => <li key={r.id} className="flex items-center justify-between py-2"><span><b>{r.name}</b> <span className="text-xs text-muted">{r.position}</span></span><span className="num font-bold text-crimson">−{fmtNum(r.amount)} ج</span></li>)}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
