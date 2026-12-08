import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { Layout, isSupervisorOnly } from './components/Layout';
import { Spinner, Empty } from './components/ui';
import { Onboarding, Pending, Suspended, AuthError, RestaurantClosed, VerifyEmail } from './pages/Gate';
import { isPlatformAdmin } from '@shared/platform';
import { Landing } from './pages/Landing';
const Home = lazy(() => import('./pages/Home'));
const MenuHub = lazy(() => import('./pages/menu/MenuHub'));
const Flashcards = lazy(() => import('./pages/menu/Flashcards'));
const CaptainChallenge = lazy(() => import('./pages/menu/CaptainChallenge'));
const RushHour = lazy(() => import('./pages/menu/RushHour'));
const Traps = lazy(() => import('./pages/menu/Traps'));
const PosSimulator = lazy(() => import('./pages/menu/PosSimulator'));
const MenuReference = lazy(() => import('./pages/menu/MenuReference'));
const Academy = lazy(() => import('./pages/academy/Academy'));
const PathPage = lazy(() => import('./pages/academy/PathPage'));
const LessonPage = lazy(() => import('./pages/academy/LessonPage'));
const JobDescriptions = lazy(() => import('./pages/academy/JobDescriptions'));
const MyDevelopment = lazy(() => import('./pages/development/MyDevelopment'));
const ManageDevelopment = lazy(() => import('./pages/development/ManageDevelopment'));
const Exams = lazy(() => import('./pages/exams/Exams'));
const TakeExam = lazy(() => import('./pages/exams/TakeExam'));
const ExamReview = lazy(() => import('./pages/exams/ExamReview'));
const ExamAdmin = lazy(() => import('./pages/exams/ExamAdmin'));
const QuestionBank = lazy(() => import('./pages/QuestionBank'));
const Evaluate = lazy(() => import('./pages/Evaluate'));
const ManagerDashboard = lazy(() => import('./pages/ManagerDashboard'));
const Employees = lazy(() => import('./pages/employees/Employees'));
const Daily = lazy(() => import('./pages/Daily'));
const DailyHistory = lazy(() => import('./pages/DailyHistory'));
const EmployeeProfile = lazy(() => import('./pages/employees/EmployeeProfile'));
const Kpi = lazy(() => import('./pages/Kpi'));
const Attendance = lazy(() => import('./pages/Attendance'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));
const Assistant = lazy(() => import('./pages/Assistant'));
const AuditLog = lazy(() => import('./pages/AuditLog'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Promotion = lazy(() => import('./pages/Promotion'));
const Scenarios = lazy(() => import('./pages/academy/Scenarios'));
const ListenOrder = lazy(() => import('./pages/menu/ListenOrder'));
const Checklist = lazy(() => import('./pages/Checklist'));
const WeeklyReport = lazy(() => import('./pages/WeeklyReport'));
const Restaurant = lazy(() => import('./pages/Restaurant'));
const Account = lazy(() => import('./pages/Account'));
const OwnerConsole = lazy(() => import('./pages/owner/OwnerConsole'));
function Guard({ min, children }) {
    const { can } = useAuth();
    return can(min) ? _jsx(_Fragment, { children: children }) : _jsx(Empty, { title: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D", children: "\u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062D\u0629 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D\u0629 \u0644\u0635\u0644\u0627\u062D\u064A\u062A\u0643." });
}
/** Training pages are for staff/captains; management (GM / restaurant manager) is sent to the follow-up dashboard. */
function Learner({ children }) {
    const { can } = useAuth();
    return can('manager') ? _jsx(Navigate, { to: "/manager", replace: true }) : _jsx(_Fragment, { children: children });
}
function Routed() {
    const { status, can, user } = useAuth();
    const loc = useLocation();
    if (status === 'loading')
        return _jsx("div", { className: "min-h-dvh grid place-items-center", children: _jsx(Spinner, { label: "\u062C\u0627\u0631\u064D \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062D\u0633\u0627\u0628\u2026" }) });
    if (status === 'signed_out')
        return _jsx(Landing, {});
    // The platform owner has his own console (separate from any restaurant); "/" takes him there.
    if (isPlatformAdmin(user?.email) && status !== 'error' && (loc.pathname === '/' || loc.pathname.startsWith('/admin'))) {
        return (_jsx(Suspense, { fallback: _jsx(Spinner, {}), children: _jsxs(Routes, { children: [_jsx(Route, { path: "admin/*", element: _jsx(OwnerConsole, {}) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/admin", replace: true }) })] }) }));
    }
    if (status === 'verify')
        return _jsx(VerifyEmail, {});
    if (status === 'onboarding')
        return _jsx(Onboarding, {});
    if (status === 'pending')
        return _jsx(Pending, {});
    if (status === 'suspended')
        return _jsx(Suspended, {});
    if (status === 'review' || status === 'blocked')
        return _jsx(RestaurantClosed, { review: status === 'review' });
    if (status === 'error')
        return _jsx(AuthError, {});
    if (isSupervisorOnly(can)) {
        // Supervisors have one job here: upload today's attendance file.
        return (_jsx(Suspense, { fallback: _jsx(Spinner, {}), children: _jsx(Routes, { children: _jsxs(Route, { element: _jsx(Layout, {}), children: [_jsx(Route, { path: "attendance", element: _jsx(Attendance, {}) }), _jsx(Route, { path: "account", element: _jsx(Account, {}) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/attendance", replace: true }) })] }) }) }));
    }
    return (_jsx(Suspense, { fallback: _jsx(Spinner, {}), children: _jsx(Routes, { children: _jsxs(Route, { element: _jsx(Layout, {}), children: [_jsx(Route, { index: true, element: _jsx(Learner, { children: _jsx(Home, {}) }) }), _jsx(Route, { path: "menu", element: _jsx(Learner, { children: _jsx(MenuHub, {}) }) }), _jsx(Route, { path: "menu/flashcards", element: _jsx(Learner, { children: _jsx(Flashcards, {}) }) }), _jsx(Route, { path: "menu/captain", element: _jsx(Learner, { children: _jsx(CaptainChallenge, {}) }) }), _jsx(Route, { path: "menu/rush", element: _jsx(Learner, { children: _jsx(RushHour, {}) }) }), _jsx(Route, { path: "menu/traps", element: _jsx(Learner, { children: _jsx(Traps, {}) }) }), _jsx(Route, { path: "menu/pos", element: _jsx(Learner, { children: _jsx(PosSimulator, {}) }) }), _jsx(Route, { path: "menu/reference", element: _jsx(MenuReference, {}) }), _jsx(Route, { path: "menu/listen", element: _jsx(Learner, { children: _jsx(ListenOrder, {}) }) }), _jsx(Route, { path: "academy/scenarios", element: _jsx(Learner, { children: _jsx(Scenarios, {}) }) }), _jsx(Route, { path: "promotion", element: _jsx(Learner, { children: _jsx(Promotion, {}) }) }), _jsx(Route, { path: "checklist", element: _jsx(Learner, { children: _jsx(Checklist, {}) }) }), _jsx(Route, { path: "weekly", element: _jsx(Guard, { min: "supervisor", children: _jsx(WeeklyReport, {}) }) }), _jsx(Route, { path: "academy", element: _jsx(Learner, { children: _jsx(Academy, {}) }) }), _jsx(Route, { path: "academy/jobs", element: _jsx(Learner, { children: _jsx(JobDescriptions, {}) }) }), _jsx(Route, { path: "academy/jobs/:jobId", element: _jsx(Learner, { children: _jsx(JobDescriptions, {}) }) }), _jsx(Route, { path: "academy/:pathId", element: _jsx(Learner, { children: _jsx(PathPage, {}) }) }), _jsx(Route, { path: "academy/:pathId/:lessonId", element: _jsx(Learner, { children: _jsx(LessonPage, {}) }) }), _jsx(Route, { path: "development", element: _jsx(Learner, { children: _jsx(MyDevelopment, {}) }) }), _jsx(Route, { path: "development/manage", element: _jsx(Guard, { min: "supervisor", children: _jsx(ManageDevelopment, {}) }) }), _jsx(Route, { path: "daily", element: _jsx(Learner, { children: _jsx(Daily, {}) }) }), _jsx(Route, { path: "daily/history", element: _jsx(Learner, { children: _jsx(DailyHistory, {}) }) }), _jsx(Route, { path: "exams", element: _jsx(Learner, { children: _jsx(Exams, {}) }) }), _jsx(Route, { path: "exams/take/:sessionId", element: _jsx(Learner, { children: _jsx(TakeExam, {}) }) }), _jsx(Route, { path: "exams/review", element: _jsx(Guard, { min: "supervisor", children: _jsx(ExamReview, {}) }) }), _jsx(Route, { path: "exams/review/:sessionId", element: _jsx(Guard, { min: "supervisor", children: _jsx(ExamReview, {}) }) }), _jsx(Route, { path: "exams/admin", element: _jsx(Guard, { min: "manager", children: _jsx(ExamAdmin, {}) }) }), _jsx(Route, { path: "questions", element: _jsx(Guard, { min: "manager", children: _jsx(QuestionBank, {}) }) }), _jsx(Route, { path: "evaluate", element: _jsx(Guard, { min: "supervisor", children: _jsx(Evaluate, {}) }) }), _jsx(Route, { path: "manager", element: _jsx(Guard, { min: "supervisor", children: _jsx(ManagerDashboard, {}) }) }), _jsx(Route, { path: "employees", element: _jsx(Guard, { min: "manager", children: _jsx(Employees, {}) }) }), _jsx(Route, { path: "employees/:id", element: _jsx(Guard, { min: "supervisor", children: _jsx(EmployeeProfile, {}) }) }), _jsx(Route, { path: "profile", element: _jsx(Learner, { children: _jsx(EmployeeProfile, { self: true }) }) }), _jsx(Route, { path: "kpi", element: _jsx(Guard, { min: "manager", children: _jsx(Kpi, {}) }) }), _jsx(Route, { path: "attendance", element: _jsx(Guard, { min: "supervisor", children: _jsx(Attendance, {}) }) }), _jsx(Route, { path: "reports", element: _jsx(Guard, { min: "manager", children: _jsx(Reports, {}) }) }), _jsx(Route, { path: "settings", element: _jsx(Guard, { min: "manager", children: _jsx(Settings, {}) }) }), _jsx(Route, { path: "setup", element: _jsx(Guard, { min: "manager", children: _jsx(Restaurant, {}) }) }), _jsx(Route, { path: "account", element: _jsx(Account, {}) }), _jsx(Route, { path: "join/*", element: _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "ai", element: _jsx(Assistant, {}) }), _jsx(Route, { path: "leaderboard", element: _jsx(Leaderboard, {}) }), _jsx(Route, { path: "audit", element: _jsx(Guard, { min: "manager", children: _jsx(AuditLog, {}) }) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/", replace: true }) })] }) }) }));
}
export function App() {
    return _jsx(AuthProvider, { children: _jsx(Routed, {}) });
}
