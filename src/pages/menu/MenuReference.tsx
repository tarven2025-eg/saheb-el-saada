import { useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { BookMarked, ShieldCheck, ShieldAlert, Pencil } from 'lucide-react';
import { useMenu } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { useSection } from '@/lib/section';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, Modal, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import { MENU_CATEGORIES, MENU_ITEMS, MENU_SOURCE, categoryById } from '@shared/data/menu2026';
import { usesBuiltInMenu } from '@/lib/tenantMenu';
import { mandatoryGuestQuestions, priceText, searchMenu, similarItemTraps, type MergedMenuItem } from '@shared/menuInsights';

function EditOverride({ item, onClose }: { item: MergedMenuItem; onClose: () => void }) {
  const { role } = useAuth();
  const toast = useToast();
  const o = item.override;
  const [f, setF] = useState({
    allergens: (o.allergens ?? []).join('، '), allergensVerified: !!o.allergensVerified, ingredientsNoteAr: o.ingredientsNoteAr ?? '', servingInfoAr: o.servingInfoAr ?? '',
    extraGuestQuestions: (o.extraGuestQuestions ?? []).join('\n'), commonMistakes: (o.commonMistakes ?? []).join('\n'), available: o.available !== false,
    verified: o.verificationStatus === 'verified', price: o.price != null ? String(o.price) : '', reason: '',
  });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const patch: Record<string, unknown> = {
        allergens: f.allergens.trim() ? f.allergens.split(/[،,]/).map((x) => x.trim()).filter(Boolean) : null, allergensVerified: f.allergensVerified,
        ingredientsNoteAr: f.ingredientsNoteAr, servingInfoAr: f.servingInfoAr, extraGuestQuestions: f.extraGuestQuestions.split('\n').filter(Boolean),
        commonMistakes: f.commonMistakes.split('\n').filter(Boolean), available: f.available, verificationStatus: f.verified ? 'verified' : 'requires_verification',
      };
      if (role === 'gm') patch.price = f.price === '' ? null : Number(f.price);
      await call('setMenuOverride', { itemId: item.id, patch, reason: f.reason });
      toast('ok', 'تم الحفظ وتسجيله في سجل التدقيق'); onClose();
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  return (
    <Modal open onClose={onClose} title={`بيانات التحقق: ${item.nameAr}`} footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button loading={busy} onClick={save} disabled={!f.reason.trim()}>حفظ</Button></>}>
      <div className="space-y-3">
        <Alert tone="warn">لا تُدخل مكونات أو حساسية إلا من مصدر معتمد (الشيف/الوصفة القياسية). اذكر المصدر في خانة السبب.</Alert>
        <Field label="مسببات الحساسية (افصل بفاصلة)" hint="اتركها فارغة إذا لم يتم التحقق"><Input value={f.allergens} onChange={(e) => setF({ ...f, allergens: e.target.value })} /></Field>
        <Checkbox checked={f.allergensVerified} onChange={(v) => setF({ ...f, allergensVerified: v })} label="تم التحقق من الحساسية من مصدر معتمد" />
        <Field label="مكونات الصنف المعتمدة (وصفة المطعم)" hint="اكتب المكونات مفصولة بعلامة + مثلًا: لبن + اسبرسو + حليب مكثف — التدريب هيسأل عليها بدل الوصفة القياسية"><Textarea value={f.ingredientsNoteAr} onChange={(e) => setF({ ...f, ingredientsNoteAr: e.target.value })} /></Field>
        <Field label="معلومات التقديم"><Input value={f.servingInfoAr} onChange={(e) => setF({ ...f, servingInfoAr: e.target.value })} /></Field>
        <Field label="أسئلة إضافية للضيف (سطر لكل سؤال)"><Textarea value={f.extraGuestQuestions} onChange={(e) => setF({ ...f, extraGuestQuestions: e.target.value })} /></Field>
        <Field label="أخطاء طلب شائعة (سطر لكل خطأ)"><Textarea value={f.commonMistakes} onChange={(e) => setF({ ...f, commonMistakes: e.target.value })} /></Field>
        {role === 'gm' && <Field label="تحديث السعر (صاحب المطعم فقط)" hint={`السعر الأصلي في المنيو: ${priceText(item.price)} — اتركه فارغًا لاستخدامه`}><Input type="number" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>}
        <Checkbox checked={f.available} onChange={(v) => setF({ ...f, available: v })} label="الصنف متاح حاليًا" />
        <Checkbox checked={f.verified} onChange={(v) => setF({ ...f, verified: v })} label="تم التحقق من بيانات الصنف بالكامل" />
        <Field label="السبب / المصدر (إلزامي)"><Input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export default function MenuReference() {
  const { items } = useMenu();
  const { can } = useAuth();
  const sec = useSection();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(sec.defaultValue);
  const [edit, setEdit] = useState<MergedMenuItem | null>(null);
  const openId = params.get('item');
  const open = items.find((i) => i.id === openId) ?? null;
  const list = useMemo(() => searchMenu(q, items).filter((i) => sec.matches(cat, i.categoryId)) as MergedMenuItem[], [q, cat, items, sec]);
  const traps = useMemo(() => (open ? similarItemTraps().filter((t) => t.a.id === open.id || t.b.id === open.id) : []), [open]);
  const grouped = MENU_CATEGORIES.map((c) => ({ c, items: list.filter((i) => i.categoryId === c.id) })).filter((g) => g.items.length);

  return (
    <div>
      <PageHeader title={sec.allowed === null ? 'مرجع المنيو الكامل' : 'مرجع منيو قسمك'} subtitle={usesBuiltInMenu() ? `المصدر: ${MENU_SOURCE.file} · ${MENU_SOURCE.billingNoteAr}` : `${MENU_ITEMS.length} صنف في منيو المطعم`} icon={<BookMarked className="size-6" />} actions={<Link to="/menu"><Button variant="secondary" size="sm">رجوع</Button></Link>} />
      {usesBuiltInMenu() && <Alert tone="info">{MENU_SOURCE.showFeeNoteAr}.</Alert>}
      <div className="my-4 grid gap-2 sm:grid-cols-[1fr_260px]">
        <Input placeholder="ابحث: ام علي، شوربه، Kofta…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={cat} onChange={(e) => setCat(e.target.value)}>{sec.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
      </div>
      <div className="space-y-5">
        {grouped.map(({ c, items: its }) => (
          <Card key={c.id} title={`${c.nameAr} · ${c.nameEn}`} subtitle={`صفحة ${c.page} · ${its.length} صنف${c.noteAr ? ' · ' + c.noteAr : ''}`}>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {its.map((i) => (
                <button key={i.id} onClick={() => setParams({ item: i.id })} className="rounded-xl border border-line p-3 text-start hover:border-teal">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="font-bold">{i.nameAr}</p><p className="text-xs text-muted" dir="ltr">{i.nameEn}</p></div>
                    <p className="num font-extrabold text-teal shrink-0">{i.effectivePrice > 0 ? i.effectivePrice : <span className="text-xs font-normal text-muted">{priceText(0)}</span>}</p>
                  </div>
                  {i.descAr && <p className="mt-1 line-clamp-2 text-xs text-muted">{i.descAr}</p>}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {i.serves === 2 && <Badge tone="gold">يكفي فردين</Badge>}
                    {i.choices?.length ? <Badge tone="teal">اختيار إلزامي</Badge> : null}
                    {i.override.available === false && <Badge tone="crimson">غير متاح</Badge>}
                    {i.override.verificationStatus === 'verified' ? <Badge tone="ok">مُتحقق</Badge> : <Badge tone="neutral">يحتاج تحقق</Badge>}
                  </div>
                </button>
              ))}
            </div>
          </Card>
        ))}
      </div>
      {open && (
        <Modal open onClose={() => setParams({})} title={open.nameAr} wide footer={can('manager') ? <Button onClick={() => setEdit(open)}><Pencil className="size-4" />تعديل المكونات والبيانات</Button> : undefined}>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 text-sm">
              <p dir="ltr" className="text-muted text-end">{open.nameEn}</p>
              <p className="text-3xl font-extrabold num text-teal">{priceText(open.effectivePrice)} {open.override.price != null && <span className="text-sm text-muted">(المطبوع {priceText(open.price)})</span>}</p>
              <p><b>القسم:</b> {categoryById(open.categoryId)?.nameAr} · <b>صفحة المنيو:</b> <span className="num">{open.page}</span></p>
              {open.serves && <p><b>يكفي:</b> فردين</p>}
              <p><b>الوصف:</b> {open.descAr ?? <span className="text-muted">لا يوجد وصف في المنيو</span>}</p>
              {open.descEn && <p dir="ltr" className="text-muted text-end">{open.descEn}</p>}
              {open.components && <p><b>المحتويات:</b> {open.components.map((c) => c.ar).join('، ')}</p>}
              {open.choices?.map((ch) => <p key={ch.labelAr}><b>{ch.labelAr}:</b> {ch.options.map((o) => o.ar).join(' / ')}</p>)}
              {categoryById(open.categoryId)?.noteAr && <p className="text-muted">{categoryById(open.categoryId)?.noteAr}</p>}
            </div>
            <div className="space-y-3 text-sm">
              <div className="rounded-xl bg-surface-2 p-3">
                <p className="font-bold mb-1">أسئلة إلزامية للضيف</p>
                {mandatoryGuestQuestions(open, open.override).length ? <ul className="list-disc ps-5">{mandatoryGuestQuestions(open, open.override).map((x) => <li key={x}>{x}</li>)}</ul> : <p className="text-muted">لا توجد خيارات إلزامية في المنيو.</p>}
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <p className="font-bold mb-1 flex items-center gap-1">{open.override.allergensVerified ? <ShieldCheck className="size-4 text-ok" /> : <ShieldAlert className="size-4 text-gold" />}الحساسية الغذائية</p>
                {open.override.allergensVerified ? <p>{open.override.allergens?.length ? open.override.allergens.join('، ') : 'لا توجد مسببات حساسية مسجلة'}</p> : <p className="text-gold font-semibold">تحتاج تحقق — لا تؤكد للضيف خلوّ الطبق من أي مسبب حساسية؛ ارجع للمطبخ.</p>}
                {open.override.ingredientsNoteAr && <p className="mt-1"><b>مكونات معتمدة:</b> {open.override.ingredientsNoteAr}</p>}
                {open.override.servingInfoAr && <p className="mt-1"><b>التقديم:</b> {open.override.servingInfoAr}</p>}
              </div>
              {(open.override.commonMistakes?.length || traps.length > 0) && (
                <div className="rounded-xl bg-crimson-soft/60 p-3">
                  <p className="font-bold mb-1">أخطاء شائعة وفخاخ</p>
                  <ul className="list-disc ps-5">
                    {open.override.commonMistakes?.map((m) => <li key={m}>{m}</li>)}
                    {traps.map((t) => { const other = t.a.id === open.id ? t.b : t.a; return <li key={other.id}>لا تخلط مع "{other.nameAr}" ({categoryById(other.categoryId)?.nameAr} – {other.price} ج.م)</li>; })}
                  </ul>
                </div>
              )}
              {open.sourceNotes?.map((n) => <Alert key={n} tone="warn">{n}</Alert>)}
            </div>
          </div>
        </Modal>
      )}
      {edit && <EditOverride item={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
