import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSection } from '@/lib/section';
import { Layers, Crown, Timer, Split, Calculator, BookMarked, BookOpen, Ear } from 'lucide-react';
import { useKpiOn, useProgress } from '@/lib/hooks';
import { Button, Card, PageHeader, Progress, Badge, Alert } from '@/components/ui';
import { MENU_CATEGORIES, MENU_ITEMS, MENU_STATS, MENU_SOURCE } from '@shared/data/menu2026';
import { usesBuiltInMenu } from '@/lib/tenantMenu';
import { masteryPercent, isWeak } from '@shared/srs';

const SECTIONS = [
  { to: '/menu/flashcards', title: 'البطاقات التعليمية', desc: 'تكرار متباعد، مستويات صعوبة، ومراجعة الأصناف الضعيفة', icon: Layers },
  { to: '/menu/captain', title: 'تحدي الكابتن', desc: 'أسئلة الضيوف الإلزامية والأوصاف ومحتويات الأطباق', icon: Crown },
  { to: '/menu/listen', title: 'اسمع الطلب', desc: 'الضيف بيقول الطلب بصوته وإنت تختار التيكت الصح — زي ضغط الصالة', icon: Ear },
  { to: '/menu/rush', title: 'تحدي ساعة الذروة (60 ثانية)', desc: 'أكبر عدد من الإجابات الصحيحة في دقيقة', icon: Timer },
  { to: '/menu/traps', title: 'الأصناف المتشابهة والفخاخ', desc: 'أسماء متشابهة بأسعار وأقسام مختلفة', icon: Split },
  { to: '/menu/pos', title: 'محاكي الكاشير و POS', desc: 'إنشاء طلب وحساب الخدمة والضريبة حسب السياسة المعتمدة', icon: Calculator },
  { to: '/menu/reference', title: 'مرجع المنيو الكامل', desc: 'كل الأصناف بالأسعار والأوصاف وحالة التحقق', icon: BookMarked },
];

export default function MenuHub() {
  const kpiOn = useKpiOn();
  const { progress } = useProgress();
  const sec = useSection();
  const { focus, hasMine, hasGrowth } = sec;
  const [view, setView] = useState<'mine' | 'growth'>(hasMine || !hasGrowth ? 'mine' : 'growth');
  const cards = progress.cards ?? {};
  const cats = MENU_CATEGORIES.filter((c) => c.group !== 'addons' && sec.matches(sec.own === null ? 'all' : view, c.id));
  // Captain challenge and the cashier simulator only matter to the floor and the cashier (and management).
  const floor = sec.isManager || focus.group === 'floor' || focus.group === 'cashier';
  const sections = SECTIONS.filter((s) => floor || (s.to !== '/menu/pos' && s.to !== '/menu/captain'));
  return (
    <div>
      <PageHeader title="تعلم المنيو" subtitle={sec.allowed === null ? `${usesBuiltInMenu() ? `منيو ${MENU_SOURCE.year} الرسمي` : 'منيو المطعم'}: ${MENU_STATS.items} صنف${MENU_STATS.addons ? ` و ${MENU_STATS.addons} إضافة` : ''} في ${MENU_STATS.categories} قسم` : `اللي يخص قسمك من ${usesBuiltInMenu() ? `منيو ${MENU_SOURCE.year} الرسمي` : 'منيو المطعم'}: ${sec.allowedItems.length} صنف`} icon={<BookOpen className="size-6" />} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map((s) => (
          <Link key={s.to} to={s.to} className="group rounded-2xl border border-line bg-surface p-4 hover:border-teal transition">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-teal-soft text-teal"><s.icon className="size-5" /></span>
              <div><p className="font-bold">{s.title}</p><p className="text-sm text-muted">{s.desc}</p></div>
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-5"><Alert tone="info">بيانات المنيو منقولة من ملف المنيو الرسمي. المكونات الكاملة والحساسية الغذائية غير مذكورة في المنيو وتظهر "تحتاج تحقق" حتى تعتمدها الإدارة.</Alert></div>
      {sec.own !== null && !hasMine && <div className="mt-5"><Alert tone="info">شغلك في {focus.labelAr} مالوش أصناف منيو تحفظها — ركّز على "احتراف قسمك" في الأكاديمية.{hasGrowth && ` ولو عاوز تترقّى لـ${sec.growthLabel}، ذاكر منيو ترقيتك هنا.`}</Alert></div>}
      {(hasMine || hasGrowth) && sec.own !== null && (
        <Card className="mt-5" title={view === 'mine' ? `أصناف قسمك: ${focus.menuLabelAr}` : `منيو ترقيتك: ${sec.growthLabel}`} subtitle={kpiOn ? 'بيانات التدريب الشخصية (لا تدخل في KPI الرسمي)' : 'بيانات التدريب الشخصية'}
          actions={hasMine && hasGrowth ? <Button size="sm" variant="secondary" onClick={() => setView((v) => (v === 'mine' ? 'growth' : 'mine'))}>{view === 'mine' ? `منيو ترقيتك (${sec.growthLabel})` : 'أصناف قسمي'}</Button> : undefined}>
          <CategoryProgress cats={cats} cards={cards} />
        </Card>
      )}
      {sec.own === null && <Card className="mt-5" title="التقدم حسب القسم" subtitle={kpiOn ? 'بيانات التدريب الشخصية (لا تدخل في KPI الرسمي)' : 'بيانات التدريب الشخصية'}>
        <CategoryProgress cats={cats} cards={cards} />
      </Card>}
    </div>
  );
}

function CategoryProgress({ cats, cards }: { cats: typeof MENU_CATEGORIES; cards: Parameters<typeof masteryPercent>[0] }) {
  return (
    <>
        <ul className="grid gap-3 md:grid-cols-2">
          {cats.map((c) => {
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
    </>
  );
}
