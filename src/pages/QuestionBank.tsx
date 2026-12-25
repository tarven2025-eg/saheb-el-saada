import { useMemo, useState } from 'react';
import { Library, Plus, CheckCheck, Archive, Wand2, Pencil, AlertTriangle } from 'lucide-react';
import { useQuestionBank } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Link } from 'react-router-dom';
import { Alert, Badge, Button, Card, Checkbox, Empty, Field, Input, Modal, PageHeader, Select, Spinner, Textarea, useToast } from '@/components/ui';
import { SayLine } from '@/components/SayLine';
import { COMPETENCIES, DIFFICULTY_LABELS, QUESTION_TYPES, ambiguityFlags, choiceCountsArray, validateQuestion, type Question, type QuestionType } from '@shared/exam';
import { ROLE_FAMILIES, type RoleFamily } from '@shared/roles';
import { matchesQuery } from '@shared/arabic';
import { fmtPct } from '@/lib/format';
import { KNOWLEDGE, TOPICS, type TopicId } from '@shared/data/knowledgeBank';
import { MENU_ITEMS, menuName } from '@shared/data/menu2026';

const CHOICE_TYPES: QuestionType[] = ['mcq', 'image', 'ingredient', 'scenario', 'guest'];

function KnowledgeBrowser() {
  const [open, setOpen] = useState<TopicId | null>(null);
  const total = TOPICS.reduce((n, t) => n + KNOWLEDGE[t.id].length, 0);
  return (
    <Card className="mt-4" title={`بنك المعرفة — ${total} سؤال في ${TOPICS.length} موضوع`} subtitle="أسئلة مكتوبة عن الخدمة والضيوف وسلامة الغذاء والقهوة والإنجليزي وغيرهم. بتدخل التدريب اليومي لوحدها، وموضوع الشهر بييجي منه سؤال كل يوم.">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {TOPICS.map((t) => (
          <button key={t.id} type="button" onClick={() => setOpen(open === t.id ? null : t.id)} className={`rounded-xl border p-3 text-start transition ${open === t.id ? 'border-teal bg-teal-soft' : 'border-line hover:bg-surface-2'}`}>
            <span className="text-xl">{t.icon}</span>
            <p className="text-sm font-bold">{t.nameAr}</p>
            <p className="text-xs text-muted"><span className="num">{KNOWLEDGE[t.id].length}</span> سؤال</p>
          </button>
        ))}
      </div>
      {open && (
        <ol className="mt-4 space-y-2 text-sm">
          {KNOWLEDGE[open].map(([d, q, correct, , why, say], i) => (
            <li key={i} className="rounded-xl border border-line p-3">
              <p className="font-semibold"><span className="num text-muted">{i + 1}.</span> {q} <Badge>{DIFFICULTY_LABELS[d]}</Badge></p>
              <p className="mt-1 text-teal">✓ {correct}</p>
              <p className="text-xs text-muted">{why}</p>
              <SayLine say={say} className="text-xs" />
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function Editor({ init, onClose }: { init: Partial<Question>; onClose: () => void }) {
  const [q, setQ] = useState<Partial<Question>>(init);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const errs = validateQuestion(q);
  const roles = q.roles ?? ['all'];
  const hasChoices = CHOICE_TYPES.includes(q.type as QuestionType);
  async function save() {
    setBusy(true);
    try { await call('upsertQuestion', { question: q }); toast('ok', 'تم الحفظ كمسودة — يحتاج اعتمادًا قبل الاستخدام الرسمي'); onClose(); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  return (
    <Modal open wide onClose={onClose} title={q.id ? 'تعديل سؤال' : 'سؤال جديد'} footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button loading={busy} disabled={errs.length > 0} onClick={save}>حفظ</Button></>}>
      {q.id && q.status === 'approved' && <div className="mb-3"><Alert tone="warn">تعديل سؤال معتمد يعيده إلى حالة "مسودة" ويستلزم إعادة الاعتماد.</Alert></div>}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="النوع"><Select value={q.type} onChange={(e) => { const type = e.target.value as QuestionType; setQ({ ...q, type, correct: type === 'tf' ? true : type === 'short' ? [] : type === 'oral' ? '' : 0, choices: CHOICE_TYPES.includes(type) ? q.choices ?? ['', ''] : undefined }); }}>{Object.entries(QUESTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="الكفاءة"><Select value={q.competency} onChange={(e) => setQ({ ...q, competency: e.target.value })}>{Object.entries(COMPETENCIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="الصعوبة"><Select value={q.difficulty} onChange={(e) => setQ({ ...q, difficulty: Number(e.target.value) as 1 })}>{[1, 2, 3].map((d) => <option key={d} value={d}>{DIFFICULTY_LABELS[d as 1]}</option>)}</Select></Field>
      </div>
      <Field label="نص السؤال" className="mt-3"><Textarea value={q.prompt} onChange={(e) => setQ({ ...q, prompt: e.target.value })} /></Field>
      {q.type === 'image' && <Field label="رابط الصورة (https)" className="mt-3"><Input dir="ltr" value={q.imageUrl ?? ''} onChange={(e) => setQ({ ...q, imageUrl: e.target.value })} /></Field>}
      {hasChoices && (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-bold">الاختيارات (حدد الصحيح)</p>
          {q.choices?.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" checked={q.correct === i} onChange={() => setQ({ ...q, correct: i })} className="accent-[var(--teal)]" aria-label="الإجابة الصحيحة" />
              <Input value={c} onChange={(e) => setQ({ ...q, choices: q.choices!.map((x, j) => (j === i ? e.target.value : x)) })} />
              <Button size="sm" variant="ghost" onClick={() => setQ({ ...q, choices: q.choices!.filter((_, j) => j !== i), correct: 0 })}>✕</Button>
            </div>
          ))}
          <Button size="sm" variant="secondary" onClick={() => setQ({ ...q, choices: [...(q.choices ?? []), ''] })}><Plus className="size-4" />اختيار</Button>
        </div>
      )}
      {q.type === 'tf' && <Field label="الإجابة" className="mt-3"><Select value={String(q.correct)} onChange={(e) => setQ({ ...q, correct: e.target.value === 'true' })}><option value="true">صح</option><option value="false">خطأ</option></Select></Field>}
      {q.type === 'short' && <Field label="كلمات مفتاحية مقبولة (افصل بفاصلة)" hint="مطابقة مبدئية — يمكن للمدير تعديل التصحيح" className="mt-3"><Input value={Array.isArray(q.correct) ? q.correct.join('، ') : ''} onChange={(e) => setQ({ ...q, correct: e.target.value.split(/[،,]/).map((x) => x.trim()).filter(Boolean) })} /></Field>}
      {q.type === 'oral' && <Field label="معيار التقييم الشفهي" className="mt-3"><Textarea value={String(q.correct ?? '')} onChange={(e) => setQ({ ...q, correct: e.target.value })} /></Field>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="الشرح"><Textarea value={q.explanation} onChange={(e) => setQ({ ...q, explanation: e.target.value })} /></Field>
        <Field label="المرجع" hint={`مثال: ${menuName()} – صفحة 7`}><Textarea value={q.reference} onChange={(e) => setQ({ ...q, reference: e.target.value })} /></Field>
      </div>
      <p className="mt-3 mb-1 text-sm font-bold">الوظائف</p>
      <div className="flex flex-wrap gap-3">
        <Checkbox checked={roles.includes('all')} onChange={(v) => setQ({ ...q, roles: v ? ['all'] : [] })} label="الجميع" />
        {Object.entries(ROLE_FAMILIES).map(([k, v]) => <Checkbox key={k} disabled={roles.includes('all')} checked={roles.includes(k as RoleFamily)} onChange={(c) => setQ({ ...q, roles: c ? [...roles.filter((x) => x !== 'all'), k as RoleFamily] : roles.filter((x) => x !== k) })} label={v.ar} />)}
      </div>
      {errs.length > 0 && <div className="mt-3"><Alert tone="warn">{errs.join(' · ')}</Alert></div>}
    </Modal>
  );
}

export default function QuestionBank() {
  const { data, loading } = useQuestionBank([], 'qb');
  const [f, setF] = useState({ q: '', status: 'all', competency: 'all', type: 'all', difficulty: 'all', role: 'all', flagged: false });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [edit, setEdit] = useState<Partial<Question> | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const list = useMemo(() => data.filter((x) =>
    (f.status === 'all' || x.status === f.status) && (f.competency === 'all' || x.competency === f.competency) && (f.type === 'all' || x.type === f.type) &&
    (f.difficulty === 'all' || String(x.difficulty) === f.difficulty) && (f.role === 'all' || x.roles.includes('all') || x.roles.includes(f.role as RoleFamily)) &&
    (!f.flagged || ambiguityFlags(x).length > 0) && matchesQuery([x.prompt, ...(x.choices ?? [])], f.q)), [data, f]);
  const counts = { draft: data.filter((x) => x.status === 'draft').length, approved: data.filter((x) => x.status === 'approved').length, archived: data.filter((x) => x.status === 'archived').length };
  async function bulk(status: 'approved' | 'archived' | 'draft') {
    setBusy(true);
    try { const r = await call<{ updated: number }>('setQuestionStatus', { ids: [...sel], status }); toast('ok', `تم تحديث ${r.updated} سؤال${status === 'approved' && r.updated < sel.size ? ' (تم تخطي أسئلة غير مكتملة)' : ''}`); setSel(new Set()); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  async function generate(source: 'menu' | 'academy') {
    setBusy(true);
    try { const r = await call<{ created: number; skipped: number }>('generateQuestionDrafts', { source }); toast('ok', `أُضيفت ${r.created} مسودة (تم تخطي ${r.skipped} موجودة)`); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  return (
    <div>
      <PageHeader title="بنك الأسئلة" subtitle={`${data.length} سؤال · ${counts.approved} معتمد · ${counts.draft} مسودة · ${counts.archived} مؤرشف`} icon={<Library className="size-6" />}
        actions={<><Button variant="secondary" loading={busy} onClick={() => generate('menu')}><Wand2 className="size-4" />توليد مسودات من المنيو</Button><Button variant="secondary" loading={busy} onClick={() => generate('academy')}><Wand2 className="size-4" />مسودات الأكاديمية</Button><Button onClick={() => setEdit({ type: 'mcq', competency: 'menu', difficulty: 1, roles: ['all'], prompt: '', choices: ['', ''], correct: 0, explanation: '', reference: '' })}><Plus className="size-4" />سؤال جديد</Button></>} />
      <Alert tone="info">الأسئلة المولّدة مستخرجة حرفيًا من المنيو الرسمي مع رقم الصفحة، لكنها تبقى "مسودة" حتى يراجعها ويعتمدها مدير. فقط الأسئلة المعتمدة تدخل الاختبارات الرسمية. الإجابات الصحيحة لا تظهر للموظفين.</Alert>
      <KnowledgeBrowser />
      <Card className="mt-4">
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-7">
          <Input className="lg:col-span-2" placeholder="بحث في نص السؤال…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="all">كل الحالات</option><option value="draft">مسودة</option><option value="approved">معتمد</option><option value="archived">مؤرشف</option></Select>
          <Select value={f.competency} onChange={(e) => setF({ ...f, competency: e.target.value })}><option value="all">كل الكفاءات</option>{Object.entries(COMPETENCIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="all">كل الأنواع</option>{Object.entries(QUESTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value })}><option value="all">كل الصعوبات</option>{[1, 2, 3].map((d) => <option key={d} value={d}>{DIFFICULTY_LABELS[d as 1]}</option>)}</Select>
          <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="all">كل الوظائف</option>{Object.entries(ROLE_FAMILIES).map(([k, v]) => <option key={k} value={k}>{v.ar}</option>)}</Select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Checkbox checked={f.flagged} onChange={(v) => setF({ ...f, flagged: v })} label="أسئلة ملتبسة فقط (حسب الإحصاءات)" />
          <span className="ms-auto text-sm text-muted">محدد: <span className="num">{sel.size}</span></span>
          <Button size="sm" variant="secondary" onClick={() => setSel(new Set(list.map((x) => x.id)))}>تحديد النتائج ({list.length})</Button>
          <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>إلغاء التحديد</Button>
          <Button size="sm" disabled={!sel.size} loading={busy} onClick={() => bulk('approved')}><CheckCheck className="size-4" />اعتماد</Button>
          <Button size="sm" variant="secondary" disabled={!sel.size} loading={busy} onClick={() => bulk('archived')}><Archive className="size-4" />أرشفة</Button>
        </div>
      </Card>
      {loading ? <Spinner /> : !data.length ? (
        <div className="mt-4"><Empty title="بنك الأسئلة لسه فاضي" icon={<Library className="size-8" />}>
          {MENU_ITEMS.length ? 'دوس «توليد مسودات من المنيو» فوق، والأسئلة هتتعمل من أصناف المنيو بتاعكم.' : <>ارفع المنيو من <Link to="/setup" className="font-bold text-teal underline">«مطعمي والاشتراك»</Link>، والأسئلة هتتولد من أصنافه.</>}
        </Empty></div>
      ) : (
        <div className="mt-4 space-y-2">
          {list.slice(0, 200).map((x) => {
            const flags = ambiguityFlags(x);
            const counts = choiceCountsArray(x.stats?.choiceCounts, x.choices?.length ?? 0);
            return (
              <div key={x.id} className="rounded-xl border border-line bg-surface p-3">
                <div className="flex items-start gap-3">
                  <input type="checkbox" className="mt-1 size-4 accent-[var(--teal)]" checked={sel.has(x.id)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(x.id); else s.delete(x.id); setSel(s); }} aria-label="تحديد" />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap gap-1 mb-1">
                      <Badge tone={x.status === 'approved' ? 'ok' : x.status === 'draft' ? 'gold' : 'neutral'}>{x.status === 'approved' ? 'معتمد' : x.status === 'draft' ? 'مسودة' : 'مؤرشف'}</Badge>
                      <Badge tone="teal">{COMPETENCIES[x.competency] ?? x.competency}</Badge>
                      <Badge>{QUESTION_TYPES[x.type]}</Badge><Badge>{DIFFICULTY_LABELS[x.difficulty]}</Badge>
                      {x.stats && x.stats.attempts > 0 && <Badge tone="neutral">إجابات: <span className="num">{x.stats.attempts}</span> · صحيح {fmtPct((x.stats.correct / x.stats.attempts) * 100)}</Badge>}
                    </div>
                    <p className="font-semibold">{x.prompt}</p>
                    {x.choices && <ol className="mt-1 grid gap-x-4 text-sm text-muted sm:grid-cols-2">{x.choices.map((c, i) => <li key={i} className={i === x.correct ? 'text-ok font-semibold' : ''}>{i === x.correct ? '✔ ' : '• '}{c}{counts[i] ? <span className="num text-xs"> ({counts[i]})</span> : null}</li>)}</ol>}
                    {x.type === 'tf' && <p className="text-sm text-ok">الإجابة: {x.correct ? 'صح' : 'خطأ'}</p>}
                    <p className="mt-1 text-xs text-muted">{x.explanation} · المرجع: {x.reference} · الكاتب: {x.author}{x.lastReviewedAt ? ` · آخر مراجعة ${x.lastReviewedAt}` : ''}</p>
                    {flags.map((fl) => <p key={fl} className="mt-1 flex items-center gap-1 text-xs text-crimson"><AlertTriangle className="size-3" />{fl}</p>)}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => setEdit(x)} aria-label="تعديل"><Pencil className="size-4" /></Button>
                </div>
              </div>
            );
          })}
          {list.length > 200 && <p className="text-center text-sm text-muted">يتم عرض أول 200 نتيجة — استخدم الفلاتر.</p>}
        </div>
      )}
      {edit && <Editor init={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
