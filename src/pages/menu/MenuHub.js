import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSection } from '@/lib/section';
import { Layers, Crown, Timer, Split, Calculator, BookMarked, BookOpen, Ear } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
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
    const { progress } = useProgress();
    const sec = useSection();
    const { focus, hasMine, hasGrowth } = sec;
    const [view, setView] = useState(hasMine || !hasGrowth ? 'mine' : 'growth');
    const cards = progress.cards ?? {};
    const cats = MENU_CATEGORIES.filter((c) => c.group !== 'addons' && sec.matches(sec.own === null ? 'all' : view, c.id));
    // Captain challenge and the cashier simulator only matter to the floor and the cashier (and management).
    const floor = sec.isManager || focus.group === 'floor' || focus.group === 'cashier';
    const sections = SECTIONS.filter((s) => floor || (s.to !== '/menu/pos' && s.to !== '/menu/captain'));
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "\u062A\u0639\u0644\u0645 \u0627\u0644\u0645\u0646\u064A\u0648", subtitle: sec.allowed === null ? `${usesBuiltInMenu() ? `منيو ${MENU_SOURCE.year} الرسمي` : 'منيو المطعم'}: ${MENU_STATS.items} صنف${MENU_STATS.addons ? ` و ${MENU_STATS.addons} إضافة` : ''} في ${MENU_STATS.categories} قسم` : `اللي يخص قسمك من ${usesBuiltInMenu() ? `منيو ${MENU_SOURCE.year} الرسمي` : 'منيو المطعم'}: ${sec.allowedItems.length} صنف`, icon: _jsx(BookOpen, { className: "size-6" }) }), _jsx("div", { className: "grid gap-3 sm:grid-cols-2 xl:grid-cols-3", children: sections.map((s) => (_jsx(Link, { to: s.to, className: "group rounded-2xl border border-line bg-surface p-4 hover:border-teal transition", children: _jsxs("div", { className: "flex items-center gap-3", children: [_jsx("span", { className: "grid size-11 place-items-center rounded-xl bg-teal-soft text-teal", children: _jsx(s.icon, { className: "size-5" }) }), _jsxs("div", { children: [_jsx("p", { className: "font-bold", children: s.title }), _jsx("p", { className: "text-sm text-muted", children: s.desc })] })] }) }, s.to))) }), _jsx("div", { className: "mt-5", children: _jsx(Alert, { tone: "info", children: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0646\u064A\u0648 \u0645\u0646\u0642\u0648\u0644\u0629 \u0645\u0646 \u0645\u0644\u0641 \u0627\u0644\u0645\u0646\u064A\u0648 \u0627\u0644\u0631\u0633\u0645\u064A. \u0627\u0644\u0645\u0643\u0648\u0646\u0627\u062A \u0627\u0644\u0643\u0627\u0645\u0644\u0629 \u0648\u0627\u0644\u062D\u0633\u0627\u0633\u064A\u0629 \u0627\u0644\u063A\u0630\u0627\u0626\u064A\u0629 \u063A\u064A\u0631 \u0645\u0630\u0643\u0648\u0631\u0629 \u0641\u064A \u0627\u0644\u0645\u0646\u064A\u0648 \u0648\u062A\u0638\u0647\u0631 \"\u062A\u062D\u062A\u0627\u062C \u062A\u062D\u0642\u0642\" \u062D\u062A\u0649 \u062A\u0639\u062A\u0645\u062F\u0647\u0627 \u0627\u0644\u0625\u062F\u0627\u0631\u0629." }) }), sec.own !== null && !hasMine && _jsx("div", { className: "mt-5", children: _jsxs(Alert, { tone: "info", children: ["\u0634\u063A\u0644\u0643 \u0641\u064A ", focus.labelAr, " \u0645\u0627\u0644\u0648\u0634 \u0623\u0635\u0646\u0627\u0641 \u0645\u0646\u064A\u0648 \u062A\u062D\u0641\u0638\u0647\u0627 \u2014 \u0631\u0643\u0651\u0632 \u0639\u0644\u0649 \"\u0627\u062D\u062A\u0631\u0627\u0641 \u0642\u0633\u0645\u0643\" \u0641\u064A \u0627\u0644\u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629.", hasGrowth && ` ولو عاوز تترقّى لـ${sec.growthLabel}، ذاكر منيو ترقيتك هنا.`] }) }), (hasMine || hasGrowth) && sec.own !== null && (_jsx(Card, { className: "mt-5", title: view === 'mine' ? `أصناف قسمك: ${focus.menuLabelAr}` : `منيو ترقيتك: ${sec.growthLabel}`, subtitle: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0634\u062E\u0635\u064A\u0629 (\u0644\u0627 \u062A\u062F\u062E\u0644 \u0641\u064A KPI \u0627\u0644\u0631\u0633\u0645\u064A)", actions: hasMine && hasGrowth ? _jsx(Button, { size: "sm", variant: "secondary", onClick: () => setView((v) => (v === 'mine' ? 'growth' : 'mine')), children: view === 'mine' ? `منيو ترقيتك (${sec.growthLabel})` : 'أصناف قسمي' }) : undefined, children: _jsx(CategoryProgress, { cats: cats, cards: cards }) })), sec.own === null && _jsx(Card, { className: "mt-5", title: "\u0627\u0644\u062A\u0642\u062F\u0645 \u062D\u0633\u0628 \u0627\u0644\u0642\u0633\u0645", subtitle: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0634\u062E\u0635\u064A\u0629 (\u0644\u0627 \u062A\u062F\u062E\u0644 \u0641\u064A KPI \u0627\u0644\u0631\u0633\u0645\u064A)", children: _jsx(CategoryProgress, { cats: cats, cards: cards }) })] }));
}
function CategoryProgress({ cats, cards }) {
    return (_jsx(_Fragment, { children: _jsx("ul", { className: "grid gap-3 md:grid-cols-2", children: cats.map((c) => {
                const ids = MENU_ITEMS.filter((i) => i.categoryId === c.id).map((i) => i.id);
                const m = masteryPercent(cards, ids);
                const seen = ids.filter((id) => cards[id]).length;
                const weak = ids.filter((id) => isWeak(cards[id])).length;
                return (_jsx("li", { children: _jsxs(Link, { to: `/menu/flashcards?category=${c.id}`, className: "block rounded-xl border border-line p-3 hover:border-teal", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-2 text-sm", children: [_jsx("span", { className: "font-semibold", children: c.nameAr }), _jsxs("span", { className: "flex gap-1", children: [weak > 0 && _jsxs(Badge, { tone: "crimson", children: ["\u0636\u0639\u064A\u0641 ", weak] }), _jsx(Badge, { tone: "neutral", children: _jsxs("span", { className: "num", children: [seen, "/", ids.length] }) }), _jsx(Badge, { tone: "teal", children: _jsxs("span", { className: "num", children: [m, "%"] }) })] })] }), _jsx(Progress, { value: m })] }) }, c.id));
            }) }) }));
}
