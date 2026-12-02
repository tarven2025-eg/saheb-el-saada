import { useState } from 'react';
import { Bot, Save } from 'lucide-react';
import { ChatPanel } from '@/components/ChatWidget';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Input, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';


export default function Assistant() {
  const { can } = useAuth();
  const toast = useToast();
  const [prompt, setPrompt] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [kind, setKind] = useState('training_plan');
  const drafts = useCollection<{ titleAr: string; kind: string; content: string; status: string; createdByName: string; createdAt: unknown }>(can('supervisor') ? 'aiDrafts' : null, [], 'ad');
  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title="المساعد الذكي" subtitle={can('supervisor') ? 'اسأله عن أي حاجة تخص الموظفين، أو اطلب منه ينفّذ: يوزّع، يقبل الطلبات، يرفع الحضور من ملف، يبعت رسايل…' : 'مساعد ودود بيرد من بيانات المطعم الرسمية وبياناتك إنت بس'} icon={<Bot className="size-6" />} />
      {can('supervisor')
        ? <Alert tone="info">المساعد <b>بيجهّز</b> الإجراء ويعرضه عليك في كارت، ومفيش حاجة بتتنفذ غير لما تدوس <b>نفّذ</b>. بيشتغل بنفس صلاحياتك بالظبط، وكل إجراء بيتسجل في سجل التدقيق باسمك. تقدر كمان ترفعله ملف Excel 📎 (كشف موظفين أو حضور اليوم) وهو يقراه ويتصرف.</Alert>
        : <Alert tone="info">المساعد لا يخترع مكونات أو معلومات حساسية، ولا يعدّل الدرجات، ولا يتكلم عن بيانات زمايلك.</Alert>}
      <ChatPanel className="mt-4 h-[65dvh] overflow-hidden rounded-2xl border border-line" />
      {can('supervisor') && (
        <Card className="mt-4" title="حفظ رد كمسودة" subtitle="انسخ الرد المفيد من المحادثة هنا لحفظه كمسودة بانتظار اعتماد المدير">
          <div className="grid gap-2 sm:grid-cols-[1fr_180px]"><Input placeholder="عنوان المسودة" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} /><Select value={kind} onChange={(e) => setKind(e.target.value)}><option value="training_plan">خطة تدريب</option><option value="question">أسئلة مقترحة</option><option value="material">مادة تدريبية</option></Select></div>
          <Textarea className="mt-2" rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="الصق المحتوى هنا" />
          <Button className="mt-2" variant="secondary" disabled={!draftTitle || !prompt.trim()} onClick={async () => { try { await call('saveAiDraft', { kind, titleAr: draftTitle, content: prompt }); toast('ok', 'حُفظت كمسودة بانتظار اعتماد المدير'); setDraftTitle(''); setPrompt(''); } catch (e) { toast('error', errorMessage(e)); } }}><Save className="size-4" />حفظ كمسودة</Button>
        </Card>
      )}
      {can('supervisor') && (
        <Card className="mt-4" title="مسودات الذكاء الاصطناعي" subtitle="لا تُستخدم أي مسودة قبل اعتماد مدير. الأسئلة المعتمدة تُضاف يدويًا لبنك الأسئلة لتمر بالتحقق الكامل.">
          {drafts.data.length === 0 ? <p className="text-sm text-muted">لا توجد مسودات</p> : (
            <ul className="space-y-3">{drafts.data.map((d) => (
              <li key={d.id} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap justify-between gap-2"><b>{d.titleAr}</b><Badge tone={d.status === 'approved' ? 'ok' : d.status === 'rejected' ? 'crimson' : 'gold'}>{{ pending_approval: 'بانتظار الاعتماد', approved: 'معتمدة', rejected: 'مرفوضة' }[d.status]}</Badge></div>
                <p className="text-xs text-muted">{d.createdByName} · {fmtDateTime(d.createdAt)}</p>
                <details className="mt-2 text-sm"><summary className="cursor-pointer text-teal">عرض المحتوى</summary><p className="mt-2 whitespace-pre-wrap">{d.content}</p></details>
                {can('manager') && d.status === 'pending_approval' && <div className="mt-2 flex gap-2"><Button size="sm" onClick={() => call('reviewAiDraft', { id: d.id, approve: true }).catch((e) => toast('error', errorMessage(e)))}>اعتماد</Button><Button size="sm" variant="secondary" onClick={() => call('reviewAiDraft', { id: d.id, approve: false }).catch((e) => toast('error', errorMessage(e)))}>رفض</Button></div>}
              </li>))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
