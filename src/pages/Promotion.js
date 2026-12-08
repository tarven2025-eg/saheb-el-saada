import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { Award, Play, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, PageHeader, useToast } from '@/components/ui';
import { positionById } from '@shared/roles';
import { PROMOTION } from '@shared/promotion';
import { promotionTarget } from '@/lib/promo';
import { localDate, monthKey } from '@shared/dates';
export default function Promotion() {
    const { eid, employee } = useAuth();
    const nav = useNavigate();
    const toast = useToast();
    const [busy, setBusy] = useState(null);
    const t0 = promotionTarget(employee);
    const targets = t0 ? [t0] : [];
    const sessions = useCollection(eid ? 'examSessions' : null, [where('employeeId', '==', eid ?? '')], `promo${eid}`);
    const month = monthKey(localDate());
    const ready = employee?.promotionReady;
    async function start(target) {
        setBusy(target);
        try {
            const r = await call('startPromotionExam', { target });
            nav(`/exams/take/${r.sessionId}`);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    }
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u0627\u0645\u062A\u062D\u0627\u0646 \u0627\u0644\u062A\u0631\u0642\u064A\u0629", subtitle: "\u0644\u0648 \u0639\u062F\u064A\u062A\u0647\u060C \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0628\u062A\u062A\u0628\u0644\u0651\u063A \u0625\u0646\u0643 \u062C\u0627\u0647\u0632 \u0644\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u062C\u0627\u064A\u0629", icon: _jsx(Award, { className: "size-6" }) }), ready && _jsxs(Alert, { tone: "ok", title: "\u0625\u0646\u062A \u062C\u0627\u0647\u0632 \u0644\u0644\u062A\u0631\u0642\u064A\u0629 \uD83C\uDF89", children: ["\u0646\u062C\u062D\u062A \u0641\u064A \u0627\u0645\u062A\u062D\u0627\u0646 ", positionById(ready.target)?.titleAr, " \u0628\u0646\u0633\u0628\u0629 ", ready.percent, "% \u064A\u0648\u0645 ", ready.date, ". \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u062A\u0628\u0644\u0651\u063A\u062A."] }), !targets.length ? (_jsxs("div", { className: "mt-3 rounded-2xl border border-line bg-surface p-8 text-center", children: [_jsx("span", { className: "mx-auto grid size-16 place-items-center rounded-full bg-surface-2 text-muted", children: _jsx(Lock, { className: "size-8" }) }), _jsx("p", { className: "mt-3 text-lg font-black", children: "\u0627\u0645\u062A\u062D\u0627\u0646 \u0627\u0644\u062A\u0631\u0642\u064A\u0629 \u0645\u0642\u0641\u0648\u0644 \uD83D\uDD12" }), _jsx("p", { className: "mt-1 text-sm text-muted", children: "\u0628\u064A\u062A\u0641\u062A\u062D \u0644\u0643 \u0625\u0646\u062A \u0628\u0633 \u0644\u0645\u0627 \u0627\u0644\u0645\u062F\u064A\u0631 \u064A\u0633\u0645\u062D\u0644\u0643 \u0645\u0646 \u0639\u0646\u062F\u0647 \u0648\u064A\u062E\u062A\u0627\u0631 \u0627\u0644\u0648\u0638\u064A\u0641\u0629 \u0627\u0644\u0644\u064A \u0647\u062A\u062A\u0631\u0642\u0649 \u0644\u0647\u0627. \u0623\u0648\u0644 \u0645\u0627 \u064A\u062A\u0641\u062A\u062D \u0647\u064A\u0648\u0635\u0644\u0643 \u0625\u0634\u0639\u0627\u0631. \u0644\u062D\u062F \u062F\u0647 \u0627\u0644\u0648\u0642\u062A \u0643\u0645\u0651\u0644 \u062A\u062F\u0631\u064A\u0628\u0643 \u0627\u0644\u064A\u0648\u0645\u064A." }), _jsx(Button, { className: "mt-4", variant: "secondary", onClick: () => nav('/daily'), children: "\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647" })] })) : (_jsxs("div", { className: "space-y-3 mt-3", children: [_jsxs(Alert, { tone: "info", children: [PROMOTION.questions, " \u0633\u0624\u0627\u0644 \u0645\u0646 \u0634\u063A\u0644 \u0627\u0644\u0648\u0638\u064A\u0641\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629 (\u0648\u0635\u0641\u0647\u0627 \u0627\u0644\u0648\u0638\u064A\u0641\u064A\u060C \u0623\u0633\u0631\u0627\u0631 \u0627\u0644\u0642\u0633\u0645\u060C \u0627\u0644\u0645\u0646\u064A\u0648 \u0628\u062A\u0627\u0639\u0647\u0627\u060C \u0648\u0645\u0648\u0627\u0642\u0641 \u062D\u0642\u064A\u0642\u064A\u0629). \u0627\u0644\u0648\u0642\u062A ", PROMOTION.seconds / 60, " \u062F\u0642\u064A\u0642\u0629\u060C \u0648\u0627\u0644\u0646\u062C\u0627\u062D \u0645\u0646 ", PROMOTION.passPercent, "%. \u0639\u0646\u062F\u0643 ", PROMOTION.attemptsPerMonth, " \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0641\u064A \u0627\u0644\u0634\u0647\u0631\u060C \u0648\u0643\u0644 \u0645\u062D\u0627\u0648\u0644\u0629 \u0623\u0633\u0626\u0644\u0629 \u0645\u062E\u062A\u0644\u0641\u0629."] }), targets.map((t) => {
                        const mine = sessions.data.filter((s) => s.promotionTarget === t);
                        const used = mine.filter((s) => s.month === month && s.status !== 'voided').length;
                        const best = Math.max(-1, ...mine.map((s) => s.result?.percent ?? -1));
                        const live = mine.find((s) => s.status === 'in_progress');
                        return (_jsxs(Card, { title: `ترقية لـ ${positionById(t)?.titleAr ?? t}`, subtitle: _jsx(Link, { className: "text-teal underline", to: `/academy/jobs/${t}`, children: "\u0627\u0642\u0631\u0627 \u0627\u0644\u0648\u0635\u0641 \u0627\u0644\u0648\u0638\u064A\u0641\u064A \u0627\u0644\u0623\u0648\u0644" }), children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2 text-sm", children: [_jsxs(Badge, { tone: "neutral", children: ["\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u0634\u0647\u0631: ", used, "/", PROMOTION.attemptsPerMonth] }), best >= 0 && _jsxs(Badge, { tone: best >= PROMOTION.passPercent ? 'ok' : 'gold', children: ["\u0623\u062D\u0633\u0646 \u0646\u062A\u064A\u062C\u0629: ", best, "%"] }), best >= PROMOTION.passPercent && _jsxs("span", { className: "flex items-center gap-1 text-ok font-bold", children: [_jsx(CheckCircle2, { className: "size-4" }), "\u0646\u0627\u062C\u062D"] })] }), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [live ? _jsxs(Button, { onClick: () => nav(`/exams/take/${live.id}`), children: [_jsx(Play, { className: "size-4" }), "\u0643\u0645\u0651\u0644 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646"] })
                                            : _jsxs(Button, { loading: busy === t, disabled: used >= PROMOTION.attemptsPerMonth, onClick: () => start(t), children: [_jsx(Play, { className: "size-4" }), used >= PROMOTION.attemptsPerMonth ? 'خلصت محاولات الشهر' : 'ابدأ الامتحان'] }), _jsx(Button, { variant: "secondary", onClick: () => nav('/daily/history'), children: "\u0630\u0627\u0643\u0631 \u0627\u0644\u0623\u0648\u0644" })] })] }, t));
                    })] }))] }));
}
