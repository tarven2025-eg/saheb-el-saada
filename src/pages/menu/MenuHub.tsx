import { Link } from 'react-router-dom';
import { Layers, Crown, Timer, Split, Calculator, BookMarked, BookOpen } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { Card, PageHeader, Progress, Badge, Alert } from '@/components/ui';
import { MENU_CATEGORIES, MENU_ITEMS, MENU_STATS, MENU_SOURCE } from '@shared/data/menu2026';
import { masteryPercent, isWeak } from '@shared/srs';

const SECTIONS = [
  { to: '/menu/flashcards', title: 'البطاقات التعليمية', desc: 'تكرار متباعد، مستويات صعوبة، ومراجعة الأصناف الضعيفة', icon: Layers },
  { to: '/menu/captain', title: 'تحدي الكابتن', desc: 'أسئلة الضيوف الإلزامية والأوصاف ومحتويات الأطباق', icon: Crown },
  { to: '/menu/rush', title: 'تحدي ساعة الذروة (60 ثانية)', desc: 'أكبر عدد من الإجابات الصحيحة في دقيقة', icon: Timer },
  { to: '/menu/traps', title: 'الأصناف المتشابهة والفخاخ', desc: 'أسماء متشابهة بأسعار وأقسام مختلفة', icon: Split },
  { to: '/menu/pos', title: 'محاكي الكاشير و POS', desc: 'إنشاء طلب وحساب الخدمة والضريبة حسب السياسة المعتمدة', icon: Calculator },
  { to: '/menu/reference', title: 'مرجع المنيو الكامل', desc: 'كل الأصناف بالأسعار والأوصاف وحالة التحقق', icon: BookMarked },
];

export default function MenuHub() {
  const { progress } = useProgress();
  const cards = progress.cards ?? {};
  return (
    <div>
      <PageHeader title="تعلم المنيو" subtitle={`منيو ${MENU_SOURCE.year} الرسمي: ${MENU_STATS.items} صنفًا و ${MENU_STATS.addons} إضافة في ${MENU_STATS.categories} قسمًا`} icon={<BookOpen className="size-6" />} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SECTIONS.map((s) => (
          <Link key={s.to} to={s.to} className="group rounded-2xl border border-line bg-surface p-4 hover:border-teal transition">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-teal-soft text-teal"><s.icon className="size-5" /></span>
              <div><p className="font-bold">{s.title}</p><p className="text-sm text-muted">{s.desc}</p></div>
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-5"><Alert tone="info">بيانات المنيو منقولة من ملف المنيو الرسمي. المكونات الكاملة والحساسية الغذائية غير مذكورة في المنيو وتظهر "تحتاج تحقق" حتى تعتمدها الإدارة.</Alert></div>
      <Card className="mt-5" title="التقدم حسب القسم" subtitle="بيانات التدريب الشخصية (لا تدخل في KPI الرسمي)">
        <ul className="grid gap-3 md:grid-cols-2">
          {MENU_CATEGORIES.filter((c) => c.group !== 'addons').map((c) => {
            const ids = MENU_ITEMS.filter((i) => i.categoryId === c.id).map((i) => i.id);
            const m = masteryPercent(cards, ids);
            const seen = ids.filter((id) => cards[id]).length;
            const weak = ids.filter((id) => isWeak(cards[id])).length;
            return (
              <li key={c.id}>
                <Link to={`/menu/flashcards?category=${c.id}`} className="block rounded-xl border border-line p-3 hover:border-teal">
                  <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold">{c.nameAr}</span>
                    <span className="flex gap-1">{weak > 0 && <Badge tone="crimson">ضعيف {weak}</Badge>}<Badge tone="neutral"><span className="num">{seen}/{ids.length}</span></Badge><Badge tone="teal"><span className="num">{m}%</span></Badge></span>
                  </div>
                  <Progress value={m} />
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
