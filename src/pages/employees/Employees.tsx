import { copyText, COPY_BY_HAND } from '@/lib/copy';
import { dutiesOf, dutyAr } from '@shared/duties';
import { namesMatch, normName } from '@shared/dailySheet';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { Users, UserPlus, Mail, Pencil, Ban, RotateCcw, ArrowLeftRight, Copy, ShieldCheck, ArrowUpCircle, ArrowDownCircle, FileSpreadsheet, Check, Unlink, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { PositionSelect } from './PositionSelect';
import { TransferEmployee } from './TransferEmployee';
import { QuickMove } from './QuickMove';
import { useBranch, ALL, MAIN_BRANCH } from '@/lib/branch';
import { useCollection, useShifts } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { ACCESS_ROLES, positionById, type AccessRole } from '@shared/roles';
import { SECTIONS, SECTION_IDS, sectionOf, isSectionId } from '@shared/sections';
import type { EmployeeDoc } from '@shared/types';
import { parseEmployeeSheet } from '@shared/dailySheet';
import { readRows } from '@/lib/sheetFile';

type Emp = EmployeeDoc & { id: string; weeklyOffDays?: number[] };
const STATUS: Record<string, [string, 'ok' | 'gold' | 'neutral' | 'crimson']> = { active: ['نشط', 'ok'], invited: ['مدعو', 'gold'], unlinked: ['بدون حساب', 'neutral'], suspended: ['موقوف', 'crimson'] };
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];


function EmployeeForm({ init, preset, emps, onClose }: { init?: Emp; preset?: { accessRole: AccessRole; positionId?: string }; emps: Emp[]; onClose: () => void }) {
  const { role } = useAuth();
  const toast = useToast();
  const br = useBranch();
  const [branchId, setBranchId] = useState(br.selected !== ALL ? br.selected : MAIN_BRANCH);
  const shifts = useShifts(init ? init.branchId : branchId);
  const [f, setF] = useState({
    fullName: init?.fullName ?? '', email: init?.email ?? '', positionId: init?.positionId ?? preset?.positionId ?? 'waiter', accessRole: (init?.accessRole ?? preset?.accessRole ?? 'staff') as AccessRole,
    employmentDate: init?.employmentDate ?? '', supervisorId: init?.supervisorId ?? '', shiftId: init?.shiftId ?? '', deviceUserId: init?.deviceUserId ?? '',
    phone: init?.phone ?? '', notes: init?.notes ?? '', employeeCode: init?.employeeCode ?? '', weeklyOffDays: init?.weeklyOffDays ?? [] as number[], invite: true, photoURL: init?.photoURL ?? '',
  });
  const [busy, setBusy] = useState(false);
  const roles = (Object.keys(ACCESS_ROLES) as AccessRole[]).filter((r) => role === 'gm' || r === 'staff' || r === 'supervisor' || r === init?.accessRole);
  async function save() {
    setBusy(true);
    try {
      const data = { ...f, email: f.email || null, supervisorId: f.supervisorId || null, shiftId: f.shiftId || null, deviceUserId: f.deviceUserId || null, employmentDate: f.employmentDate || null, photoURL: f.photoURL || null };
      if (init) {
        const { invite: _i, employeeCode: _c, ...patch } = data;
        await call('updateEmployee', { id: init.id, patch });
        toast('ok', 'تم حفظ التعديلات');
      } else {
        const r = await call<{ employeeCode: string; inviteId?: string }>('createEmployee', { ...data, ...(br.branches.length > 1 ? { branchId } : {}) });
        toast('ok', `تمت إضافة الموظف ${r.employeeCode}${r.inviteId ? ' وإرسال دعوة' : ''}`);
      }
      onClose();
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  return (
    <Modal open wide onClose={onClose} title={init ? `تعديل: ${init.fullName}` : preset?.accessRole === 'supervisor' ? 'إضافة مشرف' : preset?.accessRole === 'manager' ? 'إضافة مدير' : 'إضافة موظف'} footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button loading={busy} onClick={save} disabled={!f.fullName}>حفظ</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="الاسم بالكامل"><Input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
        {br.branches.length > 1 && (init
          ? <Field label="الفرع" hint="بيتغيّر من زرار «نقل» عشان المرتب والبصمة والمشرف يتظبطوا معاه"><Input value={br.nameOf(init.branchId)} disabled /></Field>
          : <Field label="الفرع"><Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>{br.branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr}</option>)}</Select></Field>)}
        {!init && <Field label="كود الموظف" hint={`اتركه فارغًا للتوليد التلقائي${br.branches.length > 1 ? '. نفس الكود ينفع في فرع تاني، بس مش مرتين في نفس الفرع' : ''}`}><Input dir="ltr" value={f.employeeCode} onChange={(e) => setF({ ...f, employeeCode: e.target.value })} /></Field>}
        <Field label="بريد Google" hint="الدعوة تعمل فقط عند الدخول بنفس البريد الموثّق"><Input dir="ltr" type="email" value={f.email ?? ''} onChange={(e) => setF({ ...f, email: e.target.value })} disabled={!!init?.uid} /></Field>
        <Field label="الوظيفة"><PositionSelect value={f.positionId} onChange={(v) => setF({ ...f, positionId: v, accessRole: init ? f.accessRole : positionById(v)!.defaultAccess === 'gm' ? 'manager' : positionById(v)!.defaultAccess })} /></Field>
        <Field label="الصلاحية في النظام"><Select value={f.accessRole} onChange={(e) => setF({ ...f, accessRole: e.target.value as AccessRole })}>{roles.map((r) => <option key={r} value={r}>{ACCESS_ROLES[r].ar}</option>)}</Select></Field>
        <Field label="المشرف / الكابتن المسؤول"><Select value={f.supervisorId ?? ''} onChange={(e) => setF({ ...f, supervisorId: e.target.value })}><option value="">—</option>{emps.filter((e) => e.id !== init?.id && ['supervisor', 'manager', 'gm'].includes(e.accessRole)).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select></Field>
        <Field label="تاريخ التعيين"><Input type="date" value={f.employmentDate ?? ''} onChange={(e) => setF({ ...f, employmentDate: e.target.value })} /></Field>
        <Field label="الوردية الثابتة"><Select value={f.shiftId ?? ''} onChange={(e) => setF({ ...f, shiftId: e.target.value })}><option value="">بدون (مطابقة تلقائية)</option>{shifts.data.map((s) => <option key={s.id} value={s.id}>{s.nameAr} ({s.start}–{s.end})</option>)}</Select></Field>
        <Field label="الهاتف"><Input dir="ltr" value={f.phone ?? ''} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        {f.photoURL?.startsWith('data:') ? (
          <Field label="الصورة الشخصية"><div className="flex items-center gap-3"><img src={f.photoURL} alt="" className="size-12 rounded-xl object-cover" /><Button size="sm" variant="secondary" onClick={() => setF({ ...f, photoURL: '' })}>شيل الصورة</Button></div></Field>
        ) : <Field label="رابط الصورة الشخصية (https)"><Input dir="ltr" value={f.photoURL ?? ''} onChange={(e) => setF({ ...f, photoURL: e.target.value })} /></Field>}
        <div className="sm:col-span-2"><p className="text-sm font-semibold">يوم الأجازة الثابت (اختياري)</p><p className="mb-1 text-xs text-muted">لو سبته فاضي، أول 4 أيام غياب في الشهر بتتحسب أجازة، واللي مياخدهاش بتتحسبله في المرتب.</p><div className="flex flex-wrap gap-2">{DAYS.map((d, i) => <button type="button" key={d} onClick={() => setF({ ...f, weeklyOffDays: f.weeklyOffDays.includes(i) ? f.weeklyOffDays.filter((x) => x !== i) : [...f.weeklyOffDays, i] })} className={`rounded-full border px-3 py-1 text-xs font-semibold ${f.weeklyOffDays.includes(i) ? 'bg-teal text-white border-teal dark:text-[#14171a]' : 'border-line'}`}>{d}</button>)}</div></div>
        <Field label="ملاحظات" className="sm:col-span-2"><Textarea value={f.notes ?? ''} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
      {!init && f.email && <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.invite} onChange={(e) => setF({ ...f, invite: e.target.checked })} className="accent-[var(--teal)]" />إنشاء دعوة لهذا البريد (صالحة 14 يومًا)</label>}
    </Modal>
  );
}

/** One-time import of the employees list from Excel (code + name, optional job title). */
function ImportEmployees({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const br = useBranch();
  const [branchId, setBranchId] = useState(br.selected !== ALL ? br.selected : MAIN_BRANCH);
  const [rows, setRows] = useState<{ code: string; name: string; position: string }[] | null>(null);
  const [res, setRes] = useState<{ toAdd: { code: string; name: string; positionId: string }[]; skipped: { code: string; name: string; reason: string }[] } | null>(null);
  const [err, setErr] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const to = br.multi ? { branchId } : {};
  async function pick(f: File) {
    setBusy(true); setErr([]); setRes(null);
    try {
      const p = parseEmployeeSheet(await readRows(f));
      setErr(p.errors); setRows(p.rows);
      if (p.rows.length) setRes(await call('importEmployees', { rows: p.rows, dryRun: true, ...to }));
    } catch (e) { setErr([errorMessage(e)]); }
    setBusy(false);
  }
  // Another branch has other codes and people: the list is checked again.
  async function toBranch(id: string) {
    setBranchId(id);
    if (!rows?.length) return;
    setBusy(true); setRes(null);
    try { setRes(await call('importEmployees', { rows, dryRun: true, branchId: id })); } catch (e) { setErr([errorMessage(e)]); }
    setBusy(false);
  }
  async function save() {
    setBusy(true);
    try { const r = await call<{ added: number }>('importEmployees', { rows, ...to }); toast('ok', `اتضاف ${r.added} موظف${br.multi ? ` في ${br.nameOf(branchId)}` : ''}`); onClose(); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  return (
    <Modal open wide onClose={onClose} title="استيراد الموظفين من Excel" footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button loading={busy} disabled={!res?.toAdd.length} onClick={save}>إضافة {res?.toAdd.length ?? 0} موظف</Button></>}>
      <div className="space-y-3">
        <p className="text-sm">الملف لازم يكون فيه عمود <b>الكود</b> وعمود <b>الاسم</b>، وعمود <b>الوظيفة</b> لو موجود. الكود ده هو اللي هيتكتب في ملف الحضور اليومي.</p>
        {br.multi && (br.selected === ALL
          ? <Field label="الموظفين دول في أنهي فرع؟" hint="كل فرع ليه أكواده، فالملف بيتراجع على موظفين الفرع ده بس"><Select value={branchId} disabled={busy} onChange={(e) => toBranch(e.target.value)}>{br.branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr}</option>)}</Select></Field>
          : <p className="text-sm">هيتضافوا في <b>{br.nameOf(branchId)}</b>.</p>)}
        <Input type="file" accept=".xlsx,.csv,.xls" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ''; }} />
        {err.length > 0 && <Alert tone="warn">{err.map((x) => <p key={x}>{x}</p>)}</Alert>}
        {res && (
          <>
            <p className="text-sm">هيتضاف <b className="num">{res.toAdd.length}</b> موظف{res.skipped.length ? <> · هيتساب <b className="num">{res.skipped.length}</b> (متسجلين قبل كده أو ناقصين)</> : null}. الوظيفة لو مش واضحة بتتحط "ويتر" وتقدر تعدلها بعدين.</p>
            <Table head={['الكود', 'الاسم', 'الوظيفة']} empty={!res.toAdd.length}>
              {res.toAdd.slice(0, 200).map((e) => <tr key={e.code}><td className="px-3 py-1.5 num">{e.code}</td><td className="px-3 py-1.5">{e.name}</td><td className="px-3 py-1.5">{positionById(e.positionId)?.titleAr}</td></tr>)}
            </Table>
            {res.skipped.length > 0 && (
              <ul className="space-y-1 text-xs text-muted">
                {res.skipped.slice(0, 50).map((x, i) => <li key={i}>• {x.name || '—'} {x.code && <span className="num">({x.code})</span>}: {x.reason}</li>)}
              </ul>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

const ROLE_HELP: { role: AccessRole; text: string }[] = [
  { role: 'manager', text: 'يشوف كل حاجة: الموظفين، التقييمات، الحضور، التقارير، ويدخل الدرجات. (الإدارة العليا بس اللي يضيفه)' },
  { role: 'supervisor', text: 'يرفع ملف الحضور كل يوم بس — مالوش أي صفحات تانية في الموقع.' },
];

/** Who helps the GM run the system: add a supervisor, promote an existing employee, or remove the role. */
function TeamAdmins({ emps, onAdd }: { emps: Emp[]; onAdd: (preset: { accessRole: AccessRole; positionId?: string }) => void }) {
  const { role, eid, user } = useAuth();
  const toast = useToast();
  const [pick, setPick] = useState('');
  const [to, setTo] = useState<AccessRole>('supervisor');
  const [busy, setBusy] = useState(false);
  const admins = emps.filter((e) => e.accessRole !== 'staff' && e.status !== 'suspended');
  const staff = emps.filter((e) => e.accessRole === 'staff' && e.status !== 'suspended');
  const grantable: AccessRole[] = role === 'gm' ? ['supervisor', 'manager'] : ['supervisor'];
  const setRole = async (id: string, accessRole: AccessRole) => {
    setBusy(true);
    try { await call('updateEmployee', { id, patch: { accessRole } }); toast('ok', 'تم تغيير الصلاحية'); setPick(''); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  return (
    <div className="space-y-4">
      <Card title="مين يقدر يساعدك في الإدارة؟">
        <ul className="space-y-2 text-sm">{ROLE_HELP.map((h) => <li key={h.role}><Badge tone="teal">{ACCESS_ROLES[h.role].ar}</Badge> <span className="text-muted">{h.text}</span></li>)}</ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => onAdd({ accessRole: 'supervisor', positionId: 'supervisor' })}><ShieldCheck className="size-4" />إضافة مشرف جديد</Button>
          {role === 'gm' && <Button variant="secondary" onClick={() => onAdd({ accessRole: 'manager', positionId: 'restaurant_manager' })}><ShieldCheck className="size-4" />إضافة مدير جديد</Button>}
        </div>
      </Card>
      <Card title="ترقية موظف موجود" subtitle="لو الشخص متسجل أصلًا كموظف، اختاره وحدد صلاحيته الجديدة">
        <div className="grid gap-2 sm:grid-cols-[1fr_200px_auto]">
          <Select value={pick} onChange={(e) => setPick(e.target.value)}><option value="">اختار الموظف…</option>{staff.map((e) => <option key={e.id} value={e.id}>{e.fullName} — {positionById(e.positionId)?.titleAr}</option>)}</Select>
          <Select value={to} onChange={(e) => setTo(e.target.value as AccessRole)}>{grantable.map((r) => <option key={r} value={r}>{ACCESS_ROLES[r].ar}</option>)}</Select>
          <Button loading={busy} disabled={!pick} onClick={() => setRole(pick, to)}><ArrowUpCircle className="size-4" />ترقية</Button>
        </div>
      </Card>
      <Card title="فريق الإدارة الحالي">
        <Table head={['الاسم', 'الوظيفة', 'الصلاحية', 'الحالة', '']} empty={!admins.length}>
          {admins.map((e) => (
            <tr key={e.id}>
              <td className="px-3 py-2 font-semibold">{e.fullName}<span className="block text-xs text-muted" dir="ltr">{(e.id === eid && user?.email) || e.email}</span></td>
              <td className="px-3 py-2">{positionById(e.positionId)?.titleAr}</td>
              <td className="px-3 py-2"><Badge tone={e.accessRole === 'gm' ? 'gold' : 'teal'}>{ACCESS_ROLES[e.accessRole]?.ar}</Badge></td>
              <td className="px-3 py-2"><Badge tone={STATUS[e.status]?.[1]}>{STATUS[e.status]?.[0]}</Badge></td>
              <td className="px-3 py-2">{e.accessRole !== 'gm' && e.id !== eid && (role === 'gm' || e.accessRole === 'supervisor') && <Button size="sm" variant="ghost" loading={busy} onClick={() => setRole(e.id, 'staff')}><ArrowDownCircle className="size-4" />شيل الصلاحية</Button>}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}

export default function Employees() {
  const toast = useToast();
  const { eid, user } = useAuth();
  const [tab, setTab] = useState<'list' | 'team' | 'requests' | 'invites'>('list');
  const emps = useCollection<Emp>('employees', [], 'all');
  const requests = useCollection<{ fullName: string; email: string; positionId: string; phone?: string; note?: string; status: string; createdAt: unknown; employeeCode?: string; matchedEmployeeId?: string; matchedName?: string; match?: 'ok' | 'name_mismatch' | 'conflict' | 'new'; branchId?: string }>('accessRequests', [where('status', '==', 'pending')], 'rq');
  const [bulkBusy, setBulkBusy] = useState(false);
  // Joined without a code: the same person may already have a file with no account. The manager says if it is him,
  // it is never picked for him (whoever is linked to a file sees its salary and penalties).
  const twoWords = (s: string) => s.trim().split(/\s+/).length > 1;
  const sameName = (r: { match?: string; fullName: string; branchId?: string }) => (r.match !== 'new' || !twoWords(r.fullName) ? []
    : emps.data.filter((e) => !e.uid && e.status !== 'suspended' && (e.branchId ?? MAIN_BRANCH) === (r.branchId ?? MAIN_BRANCH) && twoWords(e.fullName) && namesMatch(r.fullName, e.fullName)));
  // A record asked for by more than one account is never approved in bulk: the manager reviews those by hand.
  const claims = new Map<string, number>();
  requests.data.forEach((r) => r.matchedEmployeeId && claims.set(r.matchedEmployeeId, (claims.get(r.matchedEmployeeId) ?? 0) + 1));
  const isConflict = (r: { match?: string; matchedEmployeeId?: string }) => r.match === 'conflict' || (!!r.matchedEmployeeId && (claims.get(r.matchedEmployeeId) ?? 0) > 1);
  const matched = requests.data.filter((r) => r.match === 'ok' && !isConflict(r) && r.matchedEmployeeId && emps.data.some((e) => e.id === r.matchedEmployeeId && !e.uid));
  async function approveMatched() {
    setBulkBusy(true);
    let ok = 0;
    for (const r of matched) {
      try { await call('reviewAccessRequest', { uid: r.id, approve: true, linkEmployeeId: r.matchedEmployeeId, accessRole: 'staff' }); ok++; } catch (e) { toast('error', `${r.fullName}: ${errorMessage(e)}`); }
    }
    setBulkBusy(false);
    if (ok) toast('ok', `اتقبل ${ok} موظف واتربطوا بسجلاتهم`);
  }
  const invites = useCollection<{ email: string; employeeId: string; status: string; createdAt: unknown; expiresAtMs: number; createdByName: string }>('invites', [where('status', '==', 'pending')], 'iv');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [sec, setSec] = useState('all');
  const [form, setForm] = useState<{ init?: Emp; preset?: { accessRole: AccessRole; positionId?: string } } | null>(null);
  const [importing, setImporting] = useState(false);
  const [action, setAction] = useState<null | { kind: 'suspend' | 'activate' | 'transfer' | 'career' | 'invite' | 'unlink' | 'remove'; emp: Emp }>(null);
  const [actForm, setActForm] = useState({ reason: '', positionId: '', supervisorId: '', level: 'trainee', email: '', left: false, leftOn: '' });
  const [approve, setApprove] = useState<null | { uid: string; positionId: string; accessRole: AccessRole; supervisorId: string; linkEmployeeId: string; reason: string; conflictWith: string[]; isNew: boolean; sameName: Emp[] }>(null);
  const { inBranch, multi, nameOf, selected } = useBranch();
  const empsHere = useMemo(() => emps.data.filter(inBranch), [emps.data, inBranch]);
  const list = useMemo(() => empsHere.filter((e) => (status === 'all' || e.status === status) && (sec === 'all' || (sec === 'none' ? !sectionOf(e) : sectionOf(e) === sec)) && (!q.trim() || normName(e.fullName).includes(normName(q)) || String(e.employeeCode ?? '').includes(q.trim()) || String(e.deviceUserId ?? '').includes(q.trim()) || !!e.email?.includes(q.trim().toLowerCase()))), [empsHere, q, status, sec]);
  // «النقل السريع»: the people ticked in the list, or the one whose «نقل» was pressed.
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [moving, setMoving] = useState<string[] | null>(null);
  const pickable = list.filter((e) => e.accessRole !== 'gm');
  const pickedHere = pickable.filter((e) => picked.has(e.id));
  const pick = (id: string) => setPicked((old) => { const n = new Set(old); if (!n.delete(id)) n.add(id); return n; });
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  async function runAction() {
    if (!action) return;
    try {
      const { kind, emp } = action;
      if (kind === 'suspend' || kind === 'activate') await call('setEmployeeStatus', { id: emp.id, status: kind === 'suspend' ? 'suspended' : 'active', reason: actForm.reason, leftOn: kind === 'suspend' && actForm.left && actForm.leftOn ? actForm.leftOn : null });
      if (kind === 'career') await call('setCareerLevel', { id: emp.id, level: actForm.level, reason: actForm.reason });
      if (kind === 'invite') await call('inviteEmployee', { employeeId: emp.id, email: actForm.email });
      if (kind === 'unlink') await call('unlinkAccount', { id: emp.id, reason: actForm.reason });
      if (kind === 'remove') await call('deleteEmployee', { id: emp.id, reason: actForm.reason });
      toast('ok', 'تم التنفيذ وتسجيله في سجل التدقيق');
      setAction(null);
    } catch (e) { toast('error', errorMessage(e)); }
  }

  return (
    <div>
      <PageHeader title="إدارة الموظفين" subtitle="إضافة، دعوة، ربط الحسابات، تعديل، إيقاف، نقل، وسجل التغييرات" icon={<Users className="size-6" />} actions={<><Button onClick={() => setForm({})}><UserPlus className="size-4" />إضافة موظف</Button><Button variant="secondary" onClick={() => setForm({ preset: { accessRole: 'supervisor', positionId: 'supervisor' } })}><ShieldCheck className="size-4" />إضافة مشرف</Button><Button variant="secondary" onClick={() => setImporting(true)}><FileSpreadsheet className="size-4" />استيراد من Excel</Button></>} />
      {importing && <ImportEmployees onClose={() => setImporting(false)} />}
      <Tabs tabs={[{ id: 'list', label: 'الموظفون', count: empsHere.length }, { id: 'team', label: 'المديرين والمشرفين', count: empsHere.filter((e) => e.accessRole !== 'staff').length }, { id: 'requests', label: 'طلبات الانضمام', count: requests.data.length }, { id: 'invites', label: 'الدعوات المعلقة', count: invites.data.length }]} value={tab} onChange={setTab} />
      {tab === 'team' && <TeamAdmins emps={empsHere} onAdd={(preset) => setForm({ preset })} />}
      {tab === 'list' && (
        <Card>
          <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_180px_180px]"><Input placeholder="بحث بالاسم أو الكود أو البريد" value={q} onChange={(e) => setQ(e.target.value)} /><Select aria-label="القسم" value={sec} onChange={(e) => setSec(e.target.value)}><option value="all">كل الأقسام</option>{SECTION_IDS.map((k) => <option key={k} value={k}>{SECTIONS[k].ar} ({emps.data.filter((e) => e.status !== 'suspended' && sectionOf(e) === k).length})</option>)}<option value="none">من غير قسم</option></Select><Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">كل الحالات</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</Select></div>
          {isSectionId(sec) && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
              <b>{SECTIONS[sec].icon} قسم {SECTIONS[sec].ar}</b>
              <span className="text-muted">· {list.length} موظف · المديرين: {emps.data.filter((e) => e.managesSection === sec && e.status !== 'suspended').map((e) => e.fullName).join('، ') || 'لسه مفيش'}</span>
              <Link to="/sections" className="ms-auto text-xs font-bold text-teal hover:underline">إدارة الأقسام والتشييك ←</Link>
            </div>
          )}
          {multi && pickable.length > 0 && (
            <div className={`mb-3 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-sm ${pickedHere.length ? 'sticky top-16 z-10 border border-teal bg-teal-soft shadow-sm' : 'bg-surface-2'}`}>
              {pickedHere.length ? <>
                <b className="text-teal">{pickedHere.length} {pickedHere.length > 2 && pickedHere.length < 11 ? 'موظفين' : 'موظف'}</b>
                <Button size="sm" onClick={() => setMoving(pickedHere.map((e) => e.id))}><ArrowLeftRight className="size-4" />نقل لفرع تاني</Button>
                {pickedHere.length < pickable.length && <Button size="sm" variant="ghost" onClick={() => setPicked(new Set(pickable.map((e) => e.id)))}>علّم الكل ({pickable.length})</Button>}
                <Button size="sm" variant="ghost" onClick={() => setPicked(new Set())}>شيل العلامات</Button>
              </> : <span className="text-muted">عشان تنقل كذا موظف لفرع تاني مرة واحدة، علّم عليهم من القايمة.</span>}
            </div>
          )}
          <Table head={[...(multi ? [<span key="pick" className="sr-only">اختيار</span>] : []), 'الكود', 'الاسم', 'الوظيفة', ...(multi && selected === ALL ? ['الفرع'] : []), 'القسم', 'الصلاحية', 'المشرف', 'الحالة', 'إجراءات']} empty={!list.length}>
            {list.map((e) => (
              <tr key={e.id} className={multi && picked.has(e.id) ? 'bg-teal-soft/50' : undefined}>
                {multi && <td className="p-0">{e.accessRole !== 'gm' && <label className="grid size-11 cursor-pointer place-items-center"><input type="checkbox" className="size-5 accent-teal" checked={picked.has(e.id)} onChange={() => pick(e.id)} aria-label={`اختار ${e.fullName}`} /></label>}</td>}
                <td className="px-3 py-2 num">{e.employeeCode}</td>
                <td className="px-3 py-2 font-semibold"><Link className="hover:text-teal" to={`/employees/${e.id}`}>{e.fullName}</Link>{e.isDemo && <Badge tone="gold" className="ms-1">تجريبي</Badge>}<span className="block text-xs text-muted" dir="ltr">{(e.id === eid && user?.email) || e.email}</span></td>
                <td className="px-3 py-2">{positionById(e.positionId)?.titleAr}{dutiesOf(e as never).map((d) => <span key={d} className="mt-0.5 block text-xs font-semibold text-gold">✨ {dutyAr(d)}</span>)}</td>
                {multi && selected === ALL && <td className="px-3 py-2 text-xs">{nameOf(e.branchId)}</td>}
                <td className="px-3 py-2">{(() => { const sx = sectionOf(e); return sx ? SECTIONS[sx].ar : <span className="text-crimson">حدده</span>; })()}{isSectionId(e.managesSection) && <span className="mt-0.5 block text-xs font-semibold text-gold">🎖️ مدير القسم</span>}</td>
                <td className="px-3 py-2">{ACCESS_ROLES[e.accessRole]?.ar}</td>
                <td className="px-3 py-2">{emps.data.find((x) => x.id === e.supervisorId)?.fullName ?? '—'}</td>
                <td className="px-3 py-2"><Badge tone={STATUS[e.status]?.[1]}>{STATUS[e.status]?.[0]}</Badge></td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" title="تعديل" onClick={() => setForm({ init: e })}><Pencil className="size-4" /></Button>
                    {!e.uid && <Button size="sm" variant="ghost" title="دعوة" onClick={() => { setActForm({ ...actForm, email: e.email ?? '' }); setAction({ kind: 'invite', emp: e }); }}><Mail className="size-4" /></Button>}
                    {e.uid && e.id !== eid && e.accessRole !== 'gm' && <Button size="sm" variant="ghost" title="فك ربط الحساب (لو اتربط بحساب غلط)" onClick={() => { setActForm({ ...actForm, reason: '' }); setAction({ kind: 'unlink', emp: e }); }}><Unlink className="size-4" /></Button>}
                    {e.accessRole !== 'gm' && <Button size="sm" variant="ghost" title="نقل" aria-label={`نقل ${e.fullName}`} onClick={() => { if (multi) { setMoving([e.id]); return; } setActForm({ ...actForm, reason: '', positionId: e.positionId, supervisorId: e.supervisorId ?? '' }); setAction({ kind: 'transfer', emp: e }); }}><ArrowLeftRight className="size-4" /></Button>}
                    <Button size="sm" variant="ghost" title="المستوى الوظيفي" onClick={() => { setActForm({ ...actForm, reason: '', level: e.careerLevel ?? 'trainee' }); setAction({ kind: 'career', emp: e }); }}>⬆</Button>
                    {e.status === 'suspended' ? <Button size="sm" variant="ghost" title="إعادة تفعيل" onClick={() => { setActForm({ ...actForm, reason: '' }); setAction({ kind: 'activate', emp: e }); }}><RotateCcw className="size-4" /></Button>
                      : e.id !== eid && e.accessRole !== 'gm' && <Button size="sm" variant="ghost" title="إيقاف" onClick={() => { setActForm({ ...actForm, reason: '', left: false, leftOn: '' }); setAction({ kind: 'suspend', emp: e }); }}><Ban className="size-4 text-crimson" /></Button>}
                    {e.id !== eid && e.accessRole !== 'gm' && <Button size="sm" variant="ghost" title="حذف الموظف" onClick={() => { setActForm({ ...actForm, reason: '' }); setAction({ kind: 'remove', emp: e }); }}><Trash2 className="size-4 text-crimson" /></Button>}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {tab === 'requests' && (
        <Card>
          <Alert tone="info">الموظف بيكتب كوده واسمه أول مرة بس، والموقع بيدور على سجله من كشف الموظفين لوحده. لو الاسم مطابق للكشف هتلاقيه <b>مطابق</b> وتقبله بضغطة. ولو مطعمك من غير أكواد، الطلب بيبقى <b>موظف جديد</b>: راجع اسمه ووظيفته واقبله، ويتعمله ملف علطول.</Alert>
          {matched.length > 0 && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ok/30 bg-ok/5 p-3"><p className="text-sm font-semibold">{matched.length} طلب مطابق للكشف</p><Button size="sm" loading={bulkBusy} onClick={approveMatched}><Check className="size-4" />قبول كل المطابقين</Button></div>}
          <div className="mt-3"><Table head={['الاسم', 'الكود', 'سجله في الكشف', 'البريد', 'التاريخ', '']} empty={!requests.data.length}>
            {requests.data.map((r) => {
              const rec = emps.data.find((e) => e.id === r.matchedEmployeeId);
              return (
                <tr key={r.id}>
                  <td className="px-3 py-2 font-semibold">{r.fullName}<span className="block text-xs text-muted">{multi && selected === ALL ? `${nameOf(r.branchId)} · ` : ''}{r.phone}{r.note ? ` · ${r.note}` : ''}</span></td>
                  <td className="px-3 py-2 num">{r.employeeCode ?? '—'}</td>
                  <td className="px-3 py-2">{rec ? <>{rec.fullName}<span className="block text-xs text-muted">{positionById(rec.positionId)?.titleAr}</span>{rec.uid ? <Badge tone="crimson">متسجل بحساب تاني</Badge> : isConflict(r) ? <Badge tone="crimson">⚠️ أكتر من حساب كتب الكود ده — راجعه</Badge> : r.match === 'ok' ? <Badge tone="ok">مطابق</Badge> : <Badge tone="gold">الاسم مختلف — راجعه</Badge>}</> : <span className="text-muted">{positionById(r.positionId)?.titleAr ?? '—'}{r.match === 'new' && <Badge tone="teal">موظف جديد — من غير كود</Badge>}{sameName(r).length > 0 && <Badge tone="gold">في كشفك نفس الاسم</Badge>}</span>}</td>
                  <td className="px-3 py-2 text-xs" dir="ltr">{r.email}</td><td className="px-3 py-2 text-xs">{fmtDateTime(r.createdAt)}</td>
                  <td className="px-3 py-2"><Button size="sm" onClick={() => setApprove({ uid: r.id, positionId: r.positionId, accessRole: 'staff', supervisorId: rec?.supervisorId ?? '', linkEmployeeId: rec && !rec.uid ? rec.id : '', reason: '', conflictWith: isConflict(r) ? requests.data.filter((x) => x.id !== r.id && x.matchedEmployeeId === r.matchedEmployeeId).map((x) => `${x.fullName} (${x.email})`) : [], isNew: r.match === 'new', sameName: sameName(r) })}>مراجعة</Button></td>
                </tr>
              );
            })}
          </Table></div>
        </Card>
      )}
      {tab === 'invites' && (
        <Card>
          <Alert tone="info">أرسل للموظف رابط النظام <b dir="ltr">{appUrl}</b> واطلب منه الدخول بنفس بريد Google المسجل في الدعوة. لا يوجد إرسال بريد آلي إلا إذا تم ربط خدمة بريد (انظر docs).</Alert>
          <div className="mt-3"><Table head={['البريد', 'الموظف', 'بواسطة', 'تنتهي', '']} empty={!invites.data.length}>
            {invites.data.map((i) => (
              <tr key={i.id}>
                <td className="px-3 py-2" dir="ltr">{i.email}</td><td className="px-3 py-2">{emps.data.find((e) => e.id === i.employeeId)?.fullName}</td><td className="px-3 py-2">{i.createdByName}</td>
                <td className="px-3 py-2 text-xs">{fmtDateTime(i.expiresAtMs)}</td>
                <td className="px-3 py-2 flex gap-1"><Button size="sm" variant="ghost" onClick={async () => { const ok = await copyText(`${appUrl} — ادخل بحساب Google: ${i.email}`); toast(ok ? 'ok' : 'error', ok ? 'تم النسخ' : COPY_BY_HAND); }}><Copy className="size-4" /></Button><Button size="sm" variant="secondary" onClick={() => call('revokeInvite', { inviteId: i.id }).catch((e) => toast('error', errorMessage(e)))}>إلغاء</Button></td>
              </tr>
            ))}
          </Table></div>
        </Card>
      )}

      {form && <EmployeeForm init={form.init} preset={form.preset} emps={emps.data} onClose={() => setForm(null)} />}
      {moving && <QuickMove ids={moving} onClose={() => setMoving(null)} onMoved={(ids) => setPicked((old) => new Set([...old].filter((id) => !ids.includes(id))))} onFull={moving.length === 1 ? () => { const emp = emps.data.find((e) => e.id === moving[0]); setMoving(null); if (emp) setAction({ kind: 'transfer', emp }); } : undefined} />}
      {action?.kind === 'transfer' && <TransferEmployee emp={action.emp} emps={emps.data} onClose={() => setAction(null)} />}
      {action && action.kind !== 'transfer' && (
        <Modal open onClose={() => setAction(null)} title={{ suspend: 'إيقاف الحساب', activate: 'إعادة تفعيل', transfer: 'نقل الموظف', career: 'تحديث المستوى الوظيفي (قرار إداري)', invite: 'إرسال دعوة', unlink: 'فك ربط الحساب', remove: 'حذف الموظف' }[action.kind] + ` — ${action.emp.fullName}`} footer={<Button variant={action.kind === 'suspend' || action.kind === 'unlink' || action.kind === 'remove' ? 'danger' : 'primary'} onClick={runAction} disabled={action.kind === 'invite' ? !actForm.email : !actForm.reason || (action.kind === 'suspend' && actForm.left && !actForm.leftOn)}>تأكيد</Button>}>
          <div className="space-y-3">
            {action.kind === 'career' && <><Alert tone="warn">الترقية قرار إداري يستند لمجموع الأدلة، ولا تتم تلقائيًا بناءً على درجة.</Alert><Field label="المستوى"><Select value={actForm.level} onChange={(e) => setActForm({ ...actForm, level: e.target.value })}>{[['trainee', 'متدرب'], ['junior', 'مبتدئ'], ['qualified', 'مؤهل'], ['advanced', 'متقدم'], ['senior', 'أول'], ['team_leader', 'قائد فريق']].map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field></>}
            {action.kind === 'invite' && <Field label="بريد Google"><Input dir="ltr" value={actForm.email} onChange={(e) => setActForm({ ...actForm, email: e.target.value })} /></Field>}
            {action.kind === 'unlink' && <Alert tone="warn">حساب Google <b dir="ltr">{action.emp.email}</b> هيتشال من السجل ده ويخرج من الموقع. السجل نفسه (الكود، الحضور، الـKPI، التاريخ) مش هيتمسح، والموظف الصح يقدر يدخل بكوده ويتقبل من جديد.</Alert>}
            {action.kind === 'remove' && <Alert tone="error" title="متأكد؟">الموظف ده هيتشال من الموقع خالص: مش هيظهر في القوائم، وحسابه (لو داخل) هيخرج فورًا، وكوده هيبقى فاضي. لو هو بس موقوف مؤقتًا استخدم <b>إيقاف</b> بدل الحذف.</Alert>}
            {action.kind === 'suspend' && <Alert tone="warn">سيتم تعطيل تسجيل الدخول وإلغاء الجلسات وإزالة الصلاحيات فورًا. تبقى كل السجلات محفوظة.</Alert>}
            {action.kind === 'suspend' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={actForm.left} onChange={(e) => setActForm({ ...actForm, left: e.target.checked })} /> ساب الشغل خالص (تصفية)</label>}
            {action.kind === 'suspend' && actForm.left && <Field label="آخر يوم شغل" hint="مرتب الشهر ده هيتحسب لحد اليوم ده بس، والأيام اللي بعده مش هتتحسب غياب"><Input type="date" dir="ltr" value={actForm.leftOn} onChange={(e) => setActForm({ ...actForm, leftOn: e.target.value })} /></Field>}
            {action.kind !== 'invite' && <Field label="السبب / المبررات (إلزامي)"><Textarea value={actForm.reason} onChange={(e) => setActForm({ ...actForm, reason: e.target.value })} /></Field>}
          </div>
        </Modal>
      )}
      {approve && (
        <Modal open onClose={() => setApprove(null)} title="مراجعة طلب الانضمام" footer={<><Button variant="danger" disabled={!approve.reason} onClick={async () => { try { await call('reviewAccessRequest', { uid: approve.uid, approve: false, reason: approve.reason }); toast('ok', 'تم الرفض'); setApprove(null); } catch (e) { toast('error', errorMessage(e)); } }}>رفض</Button>
          <Button onClick={async () => { try { const { conflictWith, isNew: _isNew, sameName: _sameName, ...a } = approve; await call('reviewAccessRequest', { ...a, approve: true, linkEmployeeId: a.linkEmployeeId || null, supervisorId: a.supervisorId || null, confirmConflict: conflictWith.length > 0 }); toast('ok', 'تم القبول وتفعيل الحساب'); setApprove(null); } catch (e) { toast('error', errorMessage(e)); } }}>قبول</Button></>}>
          <div className="space-y-3">
            {approve.conflictWith.length > 0 && <Alert tone="error" title="انتبه: الكود ده كتبه أكتر من حساب">كمان كتبه: {approve.conflictWith.join('، ')}. اتأكد من الموظف بنفسك (اسأله عن الإيميل بتاعه) واقبل الحساب الصح بس، وارفض التاني.</Alert>}
            {approve.sameName.length > 0 && !approve.linkEmployeeId && <Alert tone="warn" title="في كشفك ملف بنفس الاسم">
              {approve.sameName.map((e) => <span key={e.id} className="mb-2 flex flex-wrap items-center gap-2">{e.fullName} — {positionById(e.positionId)?.titleAr}<Button size="sm" variant="secondary" onClick={() => setApprove({ ...approve, linkEmployeeId: e.id })}>هو نفسه</Button></span>)}
              لو هو نفسه اربطه بملفه عشان ميبقاش ليه ملفين. لو مش هو، كمّل عادي ويتعمله ملف جديد.
            </Alert>}
            <Field label="سجله في كشف الموظفين" hint={approve.isNew ? 'دخل من غير كود: هيتعمله ملف جديد، إلا لو اخترت ملفه من هنا' : 'الموقع بيختاره لوحده من الكود اللي كتبه الموظف'}><Select value={approve.linkEmployeeId} onChange={(e) => setApprove({ ...approve, linkEmployeeId: e.target.value })}><option value="">إنشاء سجل جديد</option>{emps.data.filter((e) => !e.uid).map((e) => <option key={e.id} value={e.id}>{e.fullName} ({e.employeeCode}{multi && selected === ALL ? ` — ${nameOf(e.branchId)}` : ''})</option>)}</Select></Field>
            {!approve.linkEmployeeId && <Field label="الوظيفة"><PositionSelect value={approve.positionId} onChange={(v) => setApprove({ ...approve, positionId: v })} /></Field>}
            <Field label="الصلاحية"><Select value={approve.accessRole} onChange={(e) => setApprove({ ...approve, accessRole: e.target.value as AccessRole })}><option value="staff">موظف</option><option value="supervisor">مشرف / كابتن</option></Select></Field>
            <Field label="المشرف"><Select value={approve.supervisorId} onChange={(e) => setApprove({ ...approve, supervisorId: e.target.value })}><option value="">—</option>{emps.data.filter((e) => ['supervisor', 'manager', 'gm'].includes(e.accessRole)).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select></Field>
            <Field label="سبب الرفض (عند الرفض)"><Input value={approve.reason} onChange={(e) => setApprove({ ...approve, reason: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
