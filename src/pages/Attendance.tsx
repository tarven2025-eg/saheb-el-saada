import { useMemo, useState } from 'react';
import { where, orderBy, limit } from 'firebase/firestore';
import { Fingerprint, Upload, RefreshCw, Plus, Pencil, Wrench, FileSpreadsheet } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { fetchAll, useCollection } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtDateTime, fmtMinutes, monthLabel } from '@/lib/format';
import { localDate, monthKey } from '@shared/dates';
import { addDays } from '@shared/srs';
import type { AttendanceDayDoc, EmployeeDoc, MonthlyKpiDoc } from '@shared/types';
import { summarizeMonth } from '@shared/attendance';
import { toCsv } from '@shared/csv';
import { positionById } from '@shared/roles';
import type { ShiftDef } from '@shared/attendance';

type Day = AttendanceDayDoc & { id: string; employeeName: string; offDay?: boolean };
const ST: Record<string, [string, 'ok' | 'gold' | 'crimson' | 'neutral']> = { present: ['حاضر', 'ok'], absent: ['غائب', 'crimson'], missing_in: ['بصمة حضور ناقصة', 'gold'], missing_out: ['بصمة انصراف ناقصة', 'gold'], off: ['راحة', 'neutral'], unscheduled_work: ['عمل بدون وردية', 'gold'] };

function Correction({ day, onClose }: { day: Day; onClose: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ action: 'add_punch', ts: `${day.date}T09:00`, type: 'in', punchId: '', reason: '' });
  const [punches, setPunches] = useState<{ id: string; ts: string; type: string; source: string; ignored?: boolean }[] | null>(null);
  const loadPunches = async () => setPunches(await fetchAll('attendancePunches', [where('employeeId', '==', day.employeeId), where('ts', '>=', `${day.date}T00:00:00`), where('ts', '<', `${addDays(day.date, 2)}T00:00:00`)]));
  return (
    <Modal open onClose={onClose} title={`تصحيح حضور: ${day.employeeName} — ${day.date}`} footer={<Button disabled={!f.reason.trim()} onClick={async () => { try { await call('correctAttendance', { employeeId: day.employeeId, date: day.date, ...f }); toast('ok', 'تم التصحيح وتسجيله'); onClose(); } catch (e) { toast('error', errorMessage(e)); } }}>تنفيذ</Button>}>
      <div className="space-y-3">
        <Alert tone="info">البصمات الأصلية لا تُحذف أبدًا؛ كل تصحيح يُحفظ بسببه واسم من نفذه في سجل التدقيق.</Alert>
        <Field label="الإجراء"><Select value={f.action} onChange={(e) => { setF({ ...f, action: e.target.value }); if (e.target.value === 'ignore_punch') loadPunches(); }}>
          <option value="add_punch">إضافة بصمة يدوية معتمدة</option><option value="ignore_punch">تجاهل بصمة خاطئة</option><option value="excuse">اعتبار التأخير/الغياب بعذر</option><option value="unexcuse">إلغاء العذر</option></Select></Field>
        {f.action === 'add_punch' && <div className="grid grid-cols-2 gap-2"><Field label="الوقت"><Input type="datetime-local" value={f.ts} onChange={(e) => setF({ ...f, ts: e.target.value })} /></Field><Field label="النوع"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="in">حضور</option><option value="out">انصراف</option></Select></Field></div>}
        {f.action === 'ignore_punch' && <Field label="البصمة"><Select value={f.punchId} onChange={(e) => setF({ ...f, punchId: e.target.value })}><option value="">اختر…</option>{(punches ?? []).filter((p) => !p.ignored).map((p) => <option key={p.id} value={p.id}>{p.ts.replace('T', ' ')} · {p.type} · {p.source}</option>)}</Select></Field>}
        <Field label="السبب (إلزامي)"><Textarea value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function Records() {
  const toast = useToast();
  const [month, setMonth] = useState(monthKey(localDate()));
  const [emp, setEmp] = useState('all');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const days = useCollection<Day>('attendanceDays', [where('month', '==', month)], `d${month}`);
  const [fix, setFix] = useState<Day | null>(null);
  const [busy, setBusy] = useState(false);
  const names = useMemo(() => Array.from(new Map(days.data.map((d) => [d.employeeId, d.employeeName])).entries()), [days.data]);
  const list = days.data.filter((d) => (emp === 'all' || d.employeeId === emp) && (!onlyIssues || d.flags.length || d.status === 'absent')).sort((a, b) => b.date.localeCompare(a.date) || a.employeeName.localeCompare(b.employeeName));
  return (
    <Card title={`سجلات ${monthLabel(month)}`} actions={<><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" /><Button size="sm" variant="secondary" loading={busy} onClick={async () => { setBusy(true); try { const r = await call<{ days: number }>('recomputeAttendance', { month }); toast('ok', `تمت إعادة حساب ${r.days} يوم`); } catch (e) { toast('error', errorMessage(e)); } setBusy(false); }}><RefreshCw className="size-4" />إعادة الحساب</Button></>}>
      <div className="mb-3 flex flex-wrap items-center gap-3"><Select className="max-w-xs" value={emp} onChange={(e) => setEmp(e.target.value)}><option value="all">كل الموظفين</option>{names.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select><Checkbox checked={onlyIssues} onChange={setOnlyIssues} label="الأيام التي بها ملاحظات فقط" /></div>
      <Table head={['التاريخ', 'الموظف', 'الحضور', 'الانصراف', 'ساعات العمل', 'تأخير', 'انصراف مبكر', 'إضافي', 'الحالة', 'ملاحظات', '']} empty={!list.length}>
        {list.map((d) => (
          <tr key={d.id}>
            <td className="px-3 py-2 num">{d.date}</td><td className="px-3 py-2 font-semibold">{d.employeeName}</td>
            <td className="px-3 py-2 num">{d.firstIn?.slice(11, 16) ?? '—'}</td><td className="px-3 py-2 num">{d.lastOut ? `${d.lastOut.slice(11, 16)}${d.lastOut.slice(0, 10) !== d.date ? ' (+1)' : ''}` : '—'}</td>
            <td className="px-3 py-2 num">{fmtMinutes(d.workedMinutes)}</td><td className="px-3 py-2 num">{d.lateMinutes ? `${d.lateMinutes} د` : '—'}</td><td className="px-3 py-2 num">{d.earlyLeaveMinutes ? `${d.earlyLeaveMinutes} د` : '—'}</td><td className="px-3 py-2 num">{d.overtimeMinutes ? fmtMinutes(d.overtimeMinutes) : '—'}</td>
            <td className="px-3 py-2"><Badge tone={ST[d.status]?.[1]}>{ST[d.status]?.[0]}</Badge>{d.excused && <Badge tone="teal" className="ms-1">بعذر</Badge>}{d.corrected && <Badge className="ms-1">مُصحَّح</Badge>}</td>
            <td className="px-3 py-2 text-xs text-muted">{d.flags.join('، ')}</td>
            <td className="px-3 py-2"><Button size="sm" variant="ghost" onClick={() => setFix(d)}><Wrench className="size-4" /></Button></td>
          </tr>
        ))}
      </Table>
      {fix && <Correction day={fix} onClose={() => setFix(null)} />}
    </Card>
  );
}

function Import() {
  const toast = useToast();
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [res, setRes] = useState<null | { inserted: number; duplicates: number; unmatched: number; errors: string[]; total: number }>(null);
  const [busy, setBusy] = useState(false);
  const unmatched = useCollection<{ deviceUserId: string; ts: string; deviceId: string }>('attendancePunches', [where('syncStatus', '==', 'unmatched'), orderBy('ts', 'desc'), limit(100)], 'um');
  const pins = Array.from(new Set(unmatched.data.map((p) => p.deviceUserId)));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="وضع الاستيراد اليدوي (CSV)" subtitle="لاستيراد ملف مُصدَّر من برنامج/جهاز البصمة — ليس اتصالًا مباشرًا بالجهاز">
        <Alert tone="warn">هذا استيراد يدوي. البصمات المستوردة تُعلَّم "مستوردة – غير مُتحقق منها" ويُمنع تكرارها تلقائيًا عند إعادة الاستيراد.</Alert>
        <div className="mt-3 space-y-3">
          <Field label="ملف CSV" hint="أعمدة مدعومة: AC-No./PIN/User ID + Time/DateTime (أو Date و Time) + State اختياري"><Input type="file" accept=".csv,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setName(f.name); setText(await f.text()); } }} /></Field>
          <Field label="معرّف الجهاز (اختياري)"><Input dir="ltr" value={deviceId} onChange={(e) => setDeviceId(e.target.value)} placeholder="SN أو اسم الجهاز" /></Field>
          {text && <p className="text-xs text-muted">{name} · <span className="num">{text.split(/\r?\n/).length - 1}</span> سطر</p>}
          <Button loading={busy} disabled={!text} onClick={async () => { setBusy(true); try { setRes(await call('importAttendanceCsv', { csvText: text, deviceId, fileName: name })); toast('ok', 'تم الاستيراد'); } catch (e) { toast('error', errorMessage(e)); } setBusy(false); }}><Upload className="size-4" />استيراد</Button>
          {res && <Alert tone={res.errors.length ? 'warn' : 'ok'} title="نتيجة الاستيراد">إجمالي {res.total} · جديد {res.inserted} · مكرر (تم تجاهله) {res.duplicates} · غير مرتبط بموظف {res.unmatched}{res.errors.length > 0 && <ul className="mt-1 list-disc ps-5 text-xs">{res.errors.slice(0, 8).map((x) => <li key={x}>{x}</li>)}</ul>}</Alert>}
        </div>
      </Card>
      <Card title="أرقام بصمة غير مرتبطة بموظفين" subtitle="اربط الرقم بالموظف من صفحة الموظفين (حقل رقم البصمة) ثم أعد الحساب">
        {pins.length ? <div className="flex flex-wrap gap-2">{pins.map((p) => <Badge key={p} tone="gold">PIN <span className="num">{p}</span> ({unmatched.data.filter((x) => x.deviceUserId === p).length})</Badge>)}</div> : <p className="text-sm text-muted">لا توجد</p>}
      </Card>
    </div>
  );
}

function Shifts() {
  const toast = useToast();
  const shifts = useCollection<ShiftDef>('shifts', [], 'sh');
  const [edit, setEdit] = useState<Partial<ShiftDef> | null>(null);
  return (
    <Card title="الورديات" actions={<Button size="sm" onClick={() => setEdit({ nameAr: '', start: '09:00', end: '17:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 30, overtimeAfterMinutes: 15 })}><Plus className="size-4" />وردية</Button>}>
      <Alert tone="info">الوردية التي تنتهي قبل بدايتها (مثل 18:00–02:00) تُعامل تلقائيًا كوردية ليلية ممتدة لليوم التالي. قيم السماح قابلة للتعديل وشفافة في الحساب.</Alert>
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

function Devices() {
  const { role } = useAuth();
  const toast = useToast();
  const devices = useCollection<{ nameAr: string; protocol: string; model: string; firmware: string; location: string; enabled: boolean; modelVerified: boolean; lastSeenAt?: unknown }>('devices', [], 'dv');
  const logs = useCollection<{ deviceId: string; protocol: string; received: number; inserted: number; duplicates: number; unmatched: number; at: unknown }>('deviceSyncLogs', [orderBy('at', 'desc'), limit(20)], 'lg');
  const [edit, setEdit] = useState<null | { id: string; nameAr: string; protocol: string; model: string; firmware: string; location: string; enabled: boolean; modelVerified: boolean; rotateSecret?: boolean; isNew: boolean }>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const project = import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '<project>';
  return (
    <div className="space-y-4">
      <Alert tone={devices.data.some((d) => d.enabled) ? 'info' : 'warn'} title={devices.data.some((d) => d.enabled) ? 'حالة التكامل' : 'لا يوجد جهاز ZKTeco متصل حاليًا'}>
        {devices.data.some((d) => d.enabled) ? 'يوجد أجهزة مفعّلة — راجع آخر مزامنة أدناه.' : 'التكامل مُجهّز لكنه غير مفعّل. يجب أولًا تحديد موديل الجهاز والفيرموير بدقة واختيار طريقة التكامل المدعومة (ADMS Push أو موصّل محلي عبر TCP/IP SDK أو الاستيراد اليدوي). لا يتم تخزين بصمات الأصابع إطلاقًا — فقط سجلات الحضور.'}
      </Alert>
      <Card title="طرق التكامل المدعومة">
        <ul className="list-disc ps-5 text-sm space-y-1 leading-7">
          <li><b>ADMS / Push:</b> الجهاز يرسل السجلات إلى <code dir="ltr">https://{project}.web.app/iclock/cdata</code> عبر بوابة آمنة (مثلًا Reverse Proxy بعنوان IP ثابت) — يُفعّل من الإعدادات مع قائمة عناوين IP المسموحة.</li>
          <li><b>موصّل محلي (TCP/IP SDK):</b> برنامج صغير داخل شبكة المطعم (<code dir="ltr">scripts/zk-connector</code>) يقرأ من الجهاز ويرسل للخادم بتوقيع HMAC.</li>
          <li><b>استيراد يدوي:</b> ملف CSV من برنامج الحضور (تبويب الاستيراد).</li>
        </ul>
      </Card>
      <Card title="الأجهزة المسجلة" actions={role === 'gm' && <Button size="sm" onClick={() => setEdit({ id: '', nameAr: '', protocol: 'adms', model: '', firmware: '', location: '', enabled: false, modelVerified: false, isNew: true })}><Plus className="size-4" />تسجيل جهاز</Button>}>
        <Table head={['SN', 'الاسم', 'الموديل / الفيرموير', 'الطريقة', 'التحقق', 'الحالة', 'آخر اتصال', '']} empty={!devices.data.length}>
          {devices.data.map((d) => <tr key={d.id}><td className="px-3 py-2 num" dir="ltr">{d.id}</td><td className="px-3 py-2">{d.nameAr}</td><td className="px-3 py-2 text-xs">{d.model} / {d.firmware || '—'}</td><td className="px-3 py-2">{d.protocol}</td><td className="px-3 py-2">{d.modelVerified ? <Badge tone="ok">موديل مُتحقق</Badge> : <Badge tone="gold">غير مُتحقق</Badge>}</td><td className="px-3 py-2">{d.enabled ? <Badge tone="ok">مفعّل</Badge> : <Badge>متوقف</Badge>}</td><td className="px-3 py-2 text-xs">{fmtDateTime(d.lastSeenAt)}</td><td className="px-3 py-2">{role === 'gm' && <Button size="sm" variant="ghost" onClick={() => setEdit({ ...d, firmware: d.firmware ?? '', location: d.location ?? '', isNew: false })}><Pencil className="size-4" /></Button>}</td></tr>)}
        </Table>
      </Card>
      <Card title="سجل المزامنة">
        <Table head={['الجهاز', 'الطريقة', 'مستلم', 'جديد', 'مكرر', 'غير مرتبط', 'الوقت']} empty={!logs.data.length}>
          {logs.data.map((l) => <tr key={l.id}><td className="px-3 py-2" dir="ltr">{l.deviceId}</td><td className="px-3 py-2">{l.protocol}</td><td className="px-3 py-2 num">{l.received}</td><td className="px-3 py-2 num">{l.inserted}</td><td className="px-3 py-2 num">{l.duplicates}</td><td className="px-3 py-2 num">{l.unmatched}</td><td className="px-3 py-2 text-xs">{fmtDateTime(l.at)}</td></tr>)}
        </Table>
      </Card>
      {edit && (
        <Modal open onClose={() => { setEdit(null); setSecret(null); }} title="جهاز حضور" footer={!secret && <Button onClick={async () => { try { const r = await call<{ secret?: string }>('upsertDevice', { device: edit, rotateSecret: edit.rotateSecret }); toast('ok', 'تم الحفظ'); if (r.secret) setSecret(r.secret); else setEdit(null); } catch (e) { toast('error', errorMessage(e)); } }}>حفظ</Button>}>
          {secret ? (
            <div className="space-y-3"><Alert tone="warn" title="انسخ المفتاح الآن — لن يظهر مرة أخرى">ضعه في إعدادات الموصّل المحلي فقط (ملف .env على جهاز داخل المطعم). لا تضعه في الواجهة أو البريد.</Alert><code className="block break-all rounded-lg bg-surface-2 p-3 text-xs" dir="ltr">{secret}</code></div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="الرقم التسلسلي SN"><Input dir="ltr" value={edit.id} disabled={!edit.isNew} onChange={(e) => setEdit({ ...edit, id: e.target.value })} /></Field>
              <Field label="الاسم"><Input value={edit.nameAr} onChange={(e) => setEdit({ ...edit, nameAr: e.target.value })} /></Field>
              <Field label="الموديل (بالضبط)"><Input dir="ltr" value={edit.model} onChange={(e) => setEdit({ ...edit, model: e.target.value })} /></Field>
              <Field label="الفيرموير"><Input dir="ltr" value={edit.firmware} onChange={(e) => setEdit({ ...edit, firmware: e.target.value })} /></Field>
              <Field label="طريقة التكامل"><Select value={edit.protocol} onChange={(e) => setEdit({ ...edit, protocol: e.target.value })}><option value="adms">ADMS / Push</option><option value="connector">موصّل محلي (HMAC)</option><option value="csv">استيراد CSV فقط</option></Select></Field>
              <Field label="الموقع"><Input value={edit.location} onChange={(e) => setEdit({ ...edit, location: e.target.value })} /></Field>
              <div className="sm:col-span-2 space-y-2">
                <Checkbox checked={edit.modelVerified} onChange={(v) => setEdit({ ...edit, modelVerified: v })} label="تم التحقق من الموديل والفيرموير ودعمهما لطريقة التكامل المختارة (من الوثائق الرسمية/المورد)" />
                <Checkbox checked={edit.enabled} onChange={(v) => setEdit({ ...edit, enabled: v })} label="تفعيل الجهاز" />
                {edit.protocol === 'connector' && !edit.isNew && <Checkbox checked={!!edit.rotateSecret} onChange={(v) => setEdit({ ...edit, rotateSecret: v })} label="إصدار مفتاح HMAC جديد" />}
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

/** Monthly sheet: each employee with days attended / days off, and the KPI that is computed automatically from it. */
function Sheet() {
  const [month, setMonth] = useState(monthKey(localDate()));
  const emps = useCollection<EmployeeDoc>('employees', [], 'sheet-e');
  const days = useCollection<Day>('attendanceDays', [where('month', '==', month)], `sheet-d${month}`);
  const kpis = useCollection<MonthlyKpiDoc>('monthlyKPI', [where('month', '==', month)], `sheet-k${month}`);
  const head = ['الكود', 'الموظف', 'الوظيفة', 'أيام الحضور', 'أيام الأجازة', 'غياب بعذر', 'غياب بدون إذن', 'أيام التأخير', 'ساعات العمل', 'الإضافي', 'KPI من 100', 'التقدير'];
  const rows = emps.data.filter((e) => e.accessRole !== 'gm' && e.status !== 'suspended').map((e) => {
    const ds = days.data.filter((d) => d.employeeId === e.id);
    const s = summarizeMonth(ds);
    const k = kpis.data.find((x) => x.employeeId === e.id);
    return [e.employeeCode, e.fullName, positionById(e.positionId)?.titleAr ?? '', s.presentDays, ds.filter((d) => d.status === 'off').length, ds.filter((d) => d.status === 'absent' && d.excused).length, s.unexcusedAbsences, s.lateArrivals, fmtMinutes(s.workedMinutes), fmtMinutes(s.overtimeMinutes), k ? k.result.total : '—', k ? k.result.gradeAr : 'لسه بيتحسب'];
  });
  const exportFile = () => {
    const blob = new Blob([toCsv([[`كشف الحضور والأجازات — ${monthLabel(month)}`], ['صاحب السعادة – مسرح ومطعم'], [], head, ...rows])], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `كشف-الحضور-${month}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <Card title={`كشف ${monthLabel(month)}`} subtitle="الـKPI بيتحسب لوحده كل يوم الصبح من الحضور والدرجات" actions={<><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" /><Button onClick={exportFile} disabled={!rows.length}><FileSpreadsheet className="size-4" />تصدير Excel</Button></>}>
      <Table head={head} empty={!rows.length}>
        {rows.map((r) => <tr key={String(r[0]) + r[1]}>{r.map((c, j) => <td key={j} className={`px-3 py-2 num whitespace-nowrap ${j === 1 ? 'font-semibold' : ''}`}>{c}</td>)}</tr>)}
      </Table>
    </Card>
  );
}

export default function Attendance() {
  const [tab, setTab] = useState<'sheet' | 'records' | 'import' | 'shifts' | 'devices'>('sheet');
  const emps = useCollection<EmployeeDoc>('employees', [where('deviceUserId', '!=', null)], 'dev');
  return (
    <div>
      <PageHeader title="الحضور والانصراف" subtitle={`${emps.data.length} موظف مرتبط برقم بصمة · الحضور مدخل شفاف في KPI وليس عقوبة تلقائية`} icon={<Fingerprint className="size-6" />} />
      <Tabs tabs={[{ id: 'sheet', label: 'كشف الشهر (Excel)' }, { id: 'records', label: 'السجلات اليومية' }, { id: 'import', label: 'استيراد يدوي' }, { id: 'shifts', label: 'الورديات' }, { id: 'devices', label: 'أجهزة ZKTeco والتكامل' }]} value={tab} onChange={setTab} />
      {tab === 'sheet' && <Sheet />}
      {tab === 'records' && <Records />}
      {tab === 'import' && <Import />}
      {tab === 'shifts' && <Shifts />}
      {tab === 'devices' && <Devices />}
    </div>
  );
}
