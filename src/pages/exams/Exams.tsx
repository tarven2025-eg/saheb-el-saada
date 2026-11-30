import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { FileCheck2, Lock, Play, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, Input, PageHeader, Table, useToast } from '@/components/ui';
import { fmtDateTime, fmtPct } from '@/lib/format';
import { EXAM_KINDS, type ExamTemplate } from '@shared/exam';
import type { ExamSessionDoc } from '@shared/types';

const STATUS: Record<string, [string, 'teal' | 'gold' | 'crimson' | 'ok' | 'neutral']> = {
  in_progress: ['جارٍ', 'gold'], submitted: ['بانتظار تصحيح يدوي', 'gold'], graded: ['مصحح', 'ok'], expired: ['منتهي', 'neutral'], voided: ['ملغى بعد مراجعة', 'crimson'],
};

export default function Exams() {
  const { eid, family } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const tpls = useCollection<ExamTemplate>('examTemplates', [where('active', '==', true)], 'active');
  const sessions = useCollection<ExamSessionDoc>(eid ? 'examSessions' : null, [where('employeeId', '==', eid ?? '')], `s${eid}`);
  const events = useCollection<{ titleAr: string; templateId: string; status: string; present: string[]; scheduledFor?: string }>(eid ? 'examEvents' : null, [where('invitees', 'array-contains', eid ?? '')], `e${eid}`);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const mine = tpls.data.filter((t) => t.roleFamilies.includes('all') || t.roleFamilies.includes(family));

  async function start(templateId: string, eventId?: string) {
    setBusy(eventId ?? templateId);
    try {
      const r = await call<{ sessionId: string }>('startExam', { templateId, eventId, accessCode: eventId ? codes[eventId] : undefined });
      nav(`/exams/take/${r.sessionId}`);
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }

  return (
    <div>
      <PageHeader title="الاختبارات" subtitle="الاختبارات الرسمية تُصحَّح على الخادم ولا تظهر الإجابات الصحيحة قبل التسليم" icon={<FileCheck2 className="size-6" />} />
      <Alert tone="info">كل موظف يحصل على نسخة مختلفة من الأسئلة بتوزيع صعوبة متكافئ. تبديل التبويب أثناء الاختبار يُسجَّل للمراجعة البشرية فقط ولا يُعتبر دليل غش. لا يتم استخدام الكاميرا أو الميكروفون.</Alert>

      {events.data.length > 0 && (
        <Card className="mt-4" title={<span className="flex items-center gap-2"><ShieldCheck className="size-4 text-teal" />جلسات مراقبة مدعو إليها</span>}>
          <div className="space-y-3">
            {events.data.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
                <div className="flex-1 min-w-48"><p className="font-bold">{ev.titleAr}</p><p className="text-xs text-muted">{ev.status === 'open' ? 'الجلسة مفتوحة' : ev.status === 'closed' ? 'انتهت الجلسة' : 'لم تبدأ بعد'} · {ev.present?.includes(eid!) ? 'تم تأكيد حضورك' : 'بانتظار تأكيد الحضور من المدير'}</p></div>
                {ev.status === 'open' && ev.present?.includes(eid!) && (
                  <div className="flex gap-2"><Input className="w-32" dir="ltr" inputMode="numeric" placeholder="رمز الدخول" value={codes[ev.id] ?? ''} onChange={(e) => setCodes({ ...codes, [ev.id]: e.target.value })} />
                    <Button loading={busy === ev.id} onClick={() => start(ev.templateId, ev.id)} disabled={!codes[ev.id]}><Play className="size-4" />ابدأ</Button></div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="mt-4" title="الاختبارات المتاحة لوظيفتك">
        {mine.length === 0 ? <Empty title="لا توجد اختبارات متاحة حاليًا" /> : (
          <div className="grid gap-3 md:grid-cols-2">
            {mine.map((t) => {
              const used = sessions.data.filter((s) => s.templateId === t.id && s.status !== 'voided').length;
              return (
                <div key={t.id} className="rounded-xl border border-line p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="font-bold">{t.titleAr}</p><p className="text-xs text-muted">{EXAM_KINDS[t.kind]} · {t.mode === 'official' ? 'رسمي' : 'تدريبي'}</p></div>
                    {t.supervisedOnly && <Badge tone="gold"><Lock className="size-3" />بإشراف</Badge>}
                  </div>
                  <p className="mt-2 text-sm text-muted">المدة <span className="num">{Math.round(t.durationSeconds / 60) || '<1'}</span> دقيقة · النجاح <span className="num">{t.passingPercent}%</span> · المحاولات <span className="num">{t.maxAttempts}</span>{t.mode === 'official' && <> · استخدمت <span className="num">{used}</span></>}</p>
                  {!t.supervisedOnly && <Button className="mt-3" size="sm" loading={busy === t.id} onClick={() => start(t.id)}><Play className="size-4" />بدء / استكمال</Button>}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="mt-4" title="سجل اختباراتي">
        <Table head={['الاختبار', 'النوع', 'المحاولة', 'الحالة', 'النتيجة', 'التاريخ', '']} empty={!sessions.data.length}>
          {[...sessions.data].sort((a, b) => (b.expiresAtMs ?? 0) - (a.expiresAtMs ?? 0)).map((s) => (
            <tr key={s.id}>
              <td className="px-3 py-2 font-semibold">{s.titleAr}{s.source === 'paper' && <Badge tone="neutral" className="ms-1">ورقي</Badge>}</td>
              <td className="px-3 py-2">{EXAM_KINDS[s.kind]}</td>
              <td className="px-3 py-2 num">{s.attemptNo}</td>
              <td className="px-3 py-2"><Badge tone={STATUS[s.status]?.[1] ?? 'neutral'}>{STATUS[s.status]?.[0] ?? s.status}</Badge></td>
              <td className="px-3 py-2 num font-bold">{fmtPct(s.result?.percent)}</td>
              <td className="px-3 py-2 text-xs">{fmtDateTime(s.submittedAt ?? s.startedAt)}</td>
              <td className="px-3 py-2">{s.source !== 'paper' && <Link className="text-teal text-sm font-semibold" to={`/exams/take/${s.id}`}>{s.status === 'in_progress' ? 'متابعة' : 'عرض'}</Link>}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
