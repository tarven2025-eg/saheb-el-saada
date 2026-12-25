import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, Search as SearchIcon, ClipboardCheck, Download, ChevronDown, AlertTriangle, CalendarClock, Upload } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useKpiOn } from '@/lib/hooks';
import { ALL, useBranch } from '@/lib/branch';
import { Alert, Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Select, Spinner, Textarea, cx, useToast } from '@/components/ui';
import { StarScores } from '@/components/StarScores';
import { localDate } from '@shared/dates';
import { addDays } from '@shared/srs';
import { ADVANCES_DAY, INSPECTION_CRITERIA, MANAGED_SECTIONS, managerDuties, SECTIONS, scorePercent, type SectionId } from '@shared/sections';
import { toCsv } from '@shared/csv';
import { downloadCsv } from '@/lib/sheetFile';
import { monthLabel } from '@/lib/format';

type Insp = { id: string; branchId: string; date: string; percent: number; issues: string; byName: string; voided: boolean; voidReason: string };
type Sec = {
  id: SectionId; ar: string; icon: string; track: 'standard' | 'section' | 'shisha';
  managers: { id: string; name: string; linked: boolean }[];
  members: { id: string; branchId: string; name: string; position: string; steward: boolean; rated: boolean; kpi: number | null; manual: boolean }[];
  ratedCount: number; avgKpi: number | null; inspections: Insp[]; inspectionAvg: number | null;
  plan: { date: string; done: boolean; past: boolean; today: boolean }[];
};
type Emp = { id: string; name: string; position: string; section: SectionId | null; manual: boolean; managesSection: string | null };
type Overview = { month: string; today: string; tracksOn: boolean; sections: Sec[]; unplaced: { id: string; name: string; position: string }[]; employees: Emp[] };

const TRACK = {
  section: '50% حضور والتزام · 20% مدير القسم · 30% تشييك مفاجئ',
  shisha: '40% حضور والتزام · 60% مدير الشيشة',
  standard: 'التقييم العادي (تدريب + عملي + حضور)',
};

function InspectModal({ sec, onClose, onSaved }: { sec: Sec; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const t = localDate();
  const [date, setDate] = useState(t);
  const [s, setS] = useState<Record<string, number>>({});
  const [issues, setIssues] = useState('');
  const [busy, setBusy] = useState(false);
  // An inspection is of one branch's kitchen / bar: with every branch on screen he says which.
  const { branches, multi, selected } = useBranch();
  const here = multi && selected === ALL ? branches.filter((b) => sec.members.some((m) => m.branchId === b.id)) : [];
  const [branch, setBranch] = useState(here[0]?.id ?? '');
  const members = branch ? sec.members.filter((m) => m.branchId === branch) : sec.members;
  const pct = scorePercent(INSPECTION_CRITERIA, s);
  const save = async () => {
    setBusy(true);
    try {
      const r = await call<{ percent: number; updated: number }>('saveInspection', { section: sec.id, date, scores: s, issues, ...(branch ? { _vb: branch } : {}) });
      toast('ok', `اتسجل التشييك ${r.percent}% على ${members.length} موظف في ${sec.ar}`);
      onSaved(); onClose();
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  return (
    <Modal open onClose={onClose} title={`تشييك مفاجئ — قسم ${sec.ar}`} footer={<Button loading={busy} disabled={pct === null || (pct < 100 && !issues.trim())} onClick={save} className="w-full">{pct === null ? 'قيّم كل النقط' : pct < 100 && !issues.trim() ? 'اكتب الغلطات اللي لقيتها' : `سجّل ${pct}% على القسم كله`}</Button>}>
      <div className="space-y-3">
        {here.length > 1 && <Field label="شيّكت على أنهي فرع؟"><Select value={branch} onChange={(e) => setBranch(e.target.value)}>{here.map((b) => <option key={b.id} value={b.id}>{b.nameAr}</option>)}</Select></Field>}
        <Alert tone="warn">الدرجة دي بتنزل على كل موظفين القسم{here.length > 1 ? ' في الفرع ده' : ''} ({members.length}) — 30% من تقييمهم الشهر ده. وكلهم هيوصلهم إشعار بالدرجة والملاحظات.</Alert>
        <div className="flex gap-2">
          <Button size="sm" variant={date === t ? 'primary' : 'secondary'} onClick={() => setDate(t)}>النهارده</Button>
          <Button size="sm" variant={date !== t ? 'primary' : 'secondary'} onClick={() => setDate(addDays(t, -1))}>امبارح</Button>
        </div>
        <StarScores criteria={INSPECTION_CRITERIA} scores={s} onChange={setS} />
        <Field label="الغلطات اللي لقيتها"><Textarea value={issues} onChange={(e) => setIssues(e.target.value)} placeholder="مثلًا: تلاجة 2 فيها أكل من غير تاريخ، الأرضية تحت الفرن مش نضيفة…" /></Field>
      </div>
    </Modal>
  );
}

function SectionCard({ sec, emps, onChanged }: { sec: Sec; emps: Emp[]; onChanged: () => void }) {
  const kpiOn = useKpiOn();
  const { multi, selected, nameOf } = useBranch();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [inspect, setInspect] = useState(false);
  const [addMgr, setAddMgr] = useState('');
  const [busy, setBusy] = useState('');
  const managed = MANAGED_SECTIONS.includes(sec.id);
  const inspected = sec.track === 'section';
  const act = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try { await fn(); toast('ok', ok); onChanged(); } catch (e) { toast('error', errorMessage(e)); }
    setBusy('');
  };
  const voidIt = (i: Insp) => {
    const reason = window.prompt(`إلغاء تشييك ${i.date} (${i.percent}%) — اكتب السبب:`);
    if (!reason?.trim()) return;
    act(`v${i.id}`, () => call('voidInspection', { id: i.id, reason }), 'اتلغى التشييك واتحسب التقييم من جديد');
  };
  const csv = () => downloadCsv(`قسم-${sec.ar}.csv`, toCsv([['الاسم', 'الوظيفة', 'استيورد', 'اتقيّم الشهر ده', ...(kpiOn ? ['KPI'] : [])], ...sec.members.map((m) => [m.name, m.position, m.steward ? 'نعم' : '', m.rated ? 'نعم' : 'لأ', ...(kpiOn ? [m.kpi ?? ''] : [])])]));
  const candidates = emps.filter((e) => !e.managesSection && (e.section === sec.id || !e.section || (sec.id === 'floor' && e.section === 'management')));
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-black">{sec.icon} {sec.ar} <span className="text-sm font-semibold text-muted">· {sec.members.length} موظف</span></h3>
          {kpiOn && <p className="text-xs text-muted">{TRACK[sec.track]}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {kpiOn && sec.avgKpi != null && <Badge tone="teal">متوسط KPI {sec.avgKpi}%</Badge>}
          {sec.track !== 'standard' && <Badge tone={sec.ratedCount === sec.members.length ? 'ok' : 'gold'}>اتقيّم {sec.ratedCount} من {sec.members.length}</Badge>}
          {inspected && <Badge tone={sec.inspectionAvg == null ? 'neutral' : sec.inspectionAvg >= 80 ? 'ok' : sec.inspectionAvg >= 60 ? 'gold' : 'crimson'}>التشييك {sec.inspectionAvg == null ? 'لسه' : `${sec.inspectionAvg}%`}</Badge>}
        </div>
      </div>

      {managed && (
        <div className="mt-3">
          <p className="text-xs font-bold text-muted">مديرين القسم</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {sec.managers.map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-2.5 py-1 text-xs font-semibold text-teal">
                {m.name}{!m.linked && <span className="text-muted">(لسه مادخلش)</span>}
                <button className="ms-1 text-crimson" title="شيله من إدارة القسم" disabled={!!busy} onClick={() => window.confirm(`تشيل ${m.name} من إدارة ${sec.ar}؟`) && act(`m${m.id}`, () => call('setSectionManager', { employeeId: m.id, section: null }), 'اتشال من إدارة القسم')}>×</button>
              </span>
            ))}
            {!sec.managers.length && <span className="text-xs text-crimson">مفيش مدير للقسم ده لسه</span>}
            <Select value={addMgr} onChange={(e) => setAddMgr(e.target.value)} className="h-8 w-auto text-xs">
              <option value="">+ عيّن مدير…</option>
              {candidates.map((e) => <option key={e.id} value={e.id}>{e.name} — {e.position}</option>)}
            </Select>
            {addMgr && <Button size="sm" loading={busy === 'add'} onClick={() => act('add', () => call('setSectionManager', { employeeId: addMgr, section: sec.id }).then(() => setAddMgr('')), 'بقى مدير القسم — وصله إشعار بمسؤولياته')}>تعيين</Button>}
          </div>
          <details className="mt-2 rounded-xl bg-surface-2 p-2.5 text-xs">
            <summary className="cursor-pointer font-bold text-teal">مدير {sec.ar} مسؤول عن إيه؟</summary>
            <ul className="mt-1.5 space-y-1">{managerDuties(sec.id).map((d, i) => <li key={i}>• {d}</li>)}</ul>
          </details>
        </div>
      )}

      {inspected && (
        <div className="mt-3 rounded-xl bg-surface-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1 text-sm font-bold"><CalendarClock className="size-4" /> مواعيد التشييك المفاجئ الشهر ده (إنت بس اللي شايفها)</p>
            <Button size="sm" onClick={() => setInspect(true)}><ClipboardCheck className="size-4" /> سجّل تشييك</Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sec.plan.map((p) => <Badge key={p.date} tone={p.done ? 'ok' : p.today ? 'crimson' : p.past ? 'gold' : 'neutral'}><span className="num">{p.date}</span> {p.done ? '✓ اتعمل' : p.today ? '← النهارده' : p.past ? 'فات ومتعملش' : ''}</Badge>)}
            {!sec.plan.length && <span className="text-xs text-muted">المواعيد بتتعمل لوحدها أول ما تفتح الصفحة في الشهر.</span>}
          </div>
          {sec.inspections.length > 0 && (
            <ul className="mt-2 divide-y divide-line text-sm">
              {sec.inspections.map((i) => (
                <li key={i.id} className={cx('flex flex-wrap items-start justify-between gap-2 py-2', i.voided && 'opacity-50')}>
                  <span><span className="num">{i.date}</span> · {i.byName}{multi && selected === ALL ? ` · ${nameOf(i.branchId)}` : ''}{i.issues && <span className="block text-xs text-muted">{i.issues}</span>}{i.voided && <span className="block text-xs text-crimson">اتلغى: {i.voidReason}</span>}</span>
                  <span className="flex items-center gap-2">
                    <Badge tone={i.voided ? 'neutral' : i.percent >= 80 ? 'ok' : i.percent >= 60 ? 'gold' : 'crimson'}>{i.percent}%</Badge>
                    {!i.voided && <button className="text-xs text-crimson underline" disabled={!!busy} onClick={() => voidIt(i)}>إلغاء</button>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button className="mt-3 flex w-full items-center justify-between text-sm font-bold text-teal" onClick={() => setOpen((o) => !o)}>
        <span>الموظفين ({sec.members.length})</span><ChevronDown className={cx('size-4 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <>
          <div className="mt-2 flex gap-2">
            <Link to={`/my-section?s=${sec.id}`}><Button size="sm" variant="secondary">قيّم القسم</Button></Link>
            <Button size="sm" variant="secondary" onClick={csv}><Download className="size-4" /> شيت القسم</Button>
          </div>
          {!sec.members.length ? <p className="mt-2 text-sm text-muted">مفيش موظفين في القسم ده.</p> : (
            <ul className="mt-2 divide-y divide-line text-sm">
              {sec.members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span><Link to={`/employees/${m.id}`} className="font-semibold hover:underline">{m.name}</Link> <span className="text-xs text-muted">{m.position}{m.steward ? ' · استيورد' : ''}</span></span>
                  <span className="flex items-center gap-1.5">
                    {sec.track !== 'standard' && <Badge tone={m.rated ? 'ok' : 'gold'}>{m.rated ? 'اتقيّم' : 'لسه'}</Badge>}
                    {kpiOn && m.kpi != null && <Badge tone="teal">{m.kpi}%</Badge>}
                    <MoveSection id={m.id} name={m.name} current={sec.id} onDone={onChanged} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {inspect && <InspectModal sec={sec} onClose={() => setInspect(false)} onSaved={onChanged} />}
    </Card>
  );
}

function MoveSection({ id, name, current, onDone }: { id: string; name: string; current: SectionId | null; onDone: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Select aria-label={`قسم ${name}`} value={current ?? ''} disabled={busy} className="h-8 w-auto text-xs" onChange={async (e) => {
      const v = e.target.value || null;
      if (!window.confirm(`تنقل ${name} لقسم ${v ? SECTIONS[v as SectionId].ar : '—'}؟ تقييمه هيتحسب من جديد.`)) return;
      setBusy(true);
      try { await call('setEmployeeSection', { employeeId: id, section: v }); toast('ok', 'اتنقل'); onDone(); } catch (err) { toast('error', errorMessage(err)); }
      setBusy(false);
    }}>
      {!current && <option value="">اختار القسم…</option>}
      {(Object.keys(SECTIONS) as SectionId[]).map((s) => <option key={s} value={s}>{SECTIONS[s].ar}</option>)}
    </Select>
  );
}

type UpInfo = {
  on: boolean; weekStart?: string; month?: string; advancesDay?: boolean;
  control?: { adv: { byName: string; rows: number | null; none: boolean } | null; holders: { id: string; name: string; linked: boolean; duty: boolean }[] } | null;
  sections: { section: SectionId; off: { byName: string; employees: number | null; whole?: boolean } | null; adv: { byName: string; rows: number | null; none?: boolean; whole?: boolean } | null; uploaders: { id: string; name: string; linked: boolean; duty: boolean }[] }[];
};

/** Who uploads each section's weekly off-days table and the advances sheet on the 15th, and whether it's in. */
function UploadsCard({ emps }: { emps: Emp[] }) {
  const toast = useToast();
  const [info, setInfo] = useState<UpInfo | null>(null);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const load = useCallback(() => { call<UpInfo>('sectionUploadInfo', {}).then(setInfo).catch(() => setInfo(null)); }, []);
  useEffect(load, [load]);
  if (!info?.on || !info.sections.length) return null;
  const setDuty = async (key: string, employeeId: string, section: SectionId | null, ok: string) => {
    setBusy(key);
    try { await call('setSectionDuty', { employeeId, section }); toast('ok', ok); setPick((p) => ({ ...p, [section ?? '']: '' })); load(); } catch (e) { toast('error', errorMessage(e)); }
    setBusy('');
  };
  const setControl = async (key: string, employeeId: string, on: boolean, ok: string) => {
    setBusy(key);
    try { await call('setControlDuty', { employeeId, on }); toast('ok', ok); setPick((p) => ({ ...p, control: '' })); load(); } catch (e) { toast('error', errorMessage(e)); }
    setBusy('');
  };
  return (
    <Card title="رفع جدول الإجازات والسلف" subtitle={`كل قسم ليه مسؤول بيرفع جدول إجازاته كل أسبوع، ولو اتأخر بيوصله تذكير كل 3 ساعات. ورقة السلف بيرفعها الكنترول لوحده (مش مسؤول القسم) للمطعم كله يوم ${ADVANCES_DAY}.`}>
      <ul className="divide-y divide-line">
        {info.sections.map((x) => (
          <li key={x.section} className="space-y-1.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b>{SECTIONS[x.section].icon} {SECTIONS[x.section].ar}</b>
              <span className="flex flex-wrap gap-1.5">
                <Link to={`/off-schedule?s=${x.section}`}><Badge tone={x.off ? 'ok' : 'crimson'}>الإجازات: {x.off ? `✓ ${x.off.byName}` : 'لسه مترفعتش'}</Badge></Link>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted">المسؤول:</span>
              {x.uploaders.map((u) => (
                <span key={u.id} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 font-semibold">
                  {u.name}{!u.linked && <span className="text-crimson">(لسه مادخلش — مش هيوصله تذكير)</span>}{!u.duty && <span className="text-muted">· مدير القسم</span>}
                  {u.duty && <button className="ms-1 text-crimson" title="شيله" disabled={!!busy} onClick={() => window.confirm(`تشيل ${u.name} من رفع إجازات ${SECTIONS[x.section].ar}؟`) && setDuty(`r${u.id}`, u.id, null, 'اتشال')}>×</button>}
                </span>
              ))}
              {!x.uploaders.length && <span className="text-crimson">مفيش حد — عيّن مسؤول</span>}
              <Select value={pick[x.section] ?? ''} onChange={(e) => setPick((p) => ({ ...p, [x.section]: e.target.value }))} className="h-8 w-auto text-xs">
                <option value="">+ عيّن مسؤول…</option>
                {emps.filter((e) => !x.uploaders.some((u) => u.id === e.id)).map((e) => <option key={e.id} value={e.id}>{e.name} — {e.position}</option>)}
              </Select>
              {pick[x.section] && <Button size="sm" loading={busy === x.section} onClick={() => setDuty(x.section, pick[x.section], x.section, `بقى مسؤول عن رفع إجازات ${SECTIONS[x.section].ar}`)}><Upload className="size-4" />تعيين</Button>}
            </div>
          </li>
        ))}
        {info.control && (
          <li className="space-y-1.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b>🧾 الكنترول <span className="text-xs font-normal text-muted">— بيرفع ورقة السلف للمطعم كله بس</span></b>
              <Link to="/advances"><Badge tone={info.control.adv ? 'ok' : info.advancesDay ? 'crimson' : 'gold'}>السلف: {info.control.adv ? (info.control.adv.none ? 'مفيش الشهر ده' : `✓ ${info.control.adv.byName}`) : `لسه (يوم ${ADVANCES_DAY})`}</Badge></Link>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted">المسؤول:</span>
              {info.control.holders.map((u) => (
                <span key={u.id} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 font-semibold">
                  {u.name}{!u.linked && <span className="text-crimson">(لسه مادخلش — مش هيوصله تذكير)</span>}{!u.duty && <span className="text-muted">· وظيفته كنترول</span>}
                  {u.duty && <button className="ms-1 text-crimson" title="شيله" disabled={!!busy} onClick={() => window.confirm(`تشيل ${u.name} من الكنترول؟`) && setControl(`c${u.id}`, u.id, false, 'اتشال من الكنترول')}>×</button>}
                </span>
              ))}
              {!info.control.holders.length && <span className="text-crimson">مفيش حد — عيّن مسؤول الكنترول</span>}
              <Select value={pick.control ?? ''} onChange={(e) => setPick((p) => ({ ...p, control: e.target.value }))} className="h-8 w-auto text-xs">
                <option value="">+ عيّن مسؤول…</option>
                {emps.filter((e) => !info.control!.holders.some((u) => u.id === e.id)).map((e) => <option key={e.id} value={e.id}>{e.name} — {e.position}</option>)}
              </Select>
              {pick.control && <Button size="sm" loading={busy === 'control'} onClick={() => setControl('control', pick.control, true, 'بقى مسؤول الكنترول (ورقة السلف)')}><Upload className="size-4" />تعيين</Button>}
            </div>
          </li>
        )}
      </ul>
    </Card>
  );
}

/** Management: every section — its managers, people, ratings done, and the surprise inspections. */
export default function Sections() {
  const kpiOn = useKpiOn();
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const load = useCallback(() => { call<Overview>('sectionsOverview', {}).then(setData).catch((e) => setErr(errorMessage(e))); }, []);
  useEffect(() => { load(); }, [load]);
  const dueToday = useMemo(() => (data?.sections ?? []).filter((s) => s.plan.some((p) => p.today && !p.done)), [data]);
  const found = q.trim() ? (data?.employees ?? []).filter((e) => e.name.includes(q.trim())).slice(0, 12) : [];
  return (
    <div className="space-y-5">
      <PageHeader title="الأقسام والتشييك" icon={<Layers className="size-6" />} subtitle={data ? `شهر ${monthLabel(data.month)} — مين في كل قسم، مين مديره، واتقيّموا ولا لأ` : ''} />
      {err && <Alert tone="error">{err}</Alert>}
      {!data && !err ? <Spinner /> : data && (
        <>
          {!data.tracksOn && <Alert tone="info">تقييم الأقسام (حضور + مدير القسم + تشييك) مفعّل لمطعم صاحب السعادة بس.</Alert>}
          {dueToday.length > 0 && <Alert tone="warn">🔍 النهارده ميعاد تشييك مفاجئ على: {dueToday.map((s) => s.ar).join('، ')}. ادخل شيّك بنفسك من غير ما تبلّغ حد.</Alert>}
          <UploadsCard emps={data.employees} />
          {data.unplaced.length > 0 && (
            <Card className="border-crimson/40">
              <p className="flex items-center gap-1 font-bold text-crimson"><AlertTriangle className="size-4" /> {data.unplaced.length} استيورد لسه مالهمش قسم — {kpiOn ? 'تقييمهم وحافزهم مستنيين تحددهم' : 'حدد قسم كل واحد'}</p>
              <ul className="mt-2 divide-y divide-line text-sm">
                {data.unplaced.map((u) => <li key={u.id} className="flex items-center justify-between gap-2 py-2"><span>{u.name} <span className="text-xs text-muted">{u.position}</span></span><MoveSection id={u.id} name={u.name} current={null} onDone={load} /></li>)}
              </ul>
            </Card>
          )}
          <Card>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input className="ps-9" placeholder="دوّر على موظف تعرف قسمه أو تنقله" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {q.trim() && (!found.length ? <Empty title="مفيش حد بالاسم ده" /> : (
              <ul className="mt-2 divide-y divide-line text-sm">
                {found.map((e) => <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{e.name} <span className="text-xs text-muted">{e.position}{e.managesSection ? ` · مدير ${SECTIONS[e.managesSection as SectionId]?.ar ?? ''}` : ''}</span></span><MoveSection id={e.id} name={e.name} current={e.section} onDone={load} /></li>)}
              </ul>
            ))}
          </Card>
          {data.sections.filter((s) => s.members.length || MANAGED_SECTIONS.includes(s.id)).map((s) => <SectionCard key={s.id} sec={s} emps={data.employees} onChanged={load} />)}
        </>
      )}
    </div>
  );
}
