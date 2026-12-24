import { PlatformConfigProvider, ThemeApplier } from './lib/platformConfig';
import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { Layout, isSupervisorOnly } from './components/Layout';
import { Spinner, Empty } from './components/ui';
import { Onboarding, Pending, Suspended, AuthError, RestaurantClosed, VerifyEmail } from './pages/Gate';
import { isPlatformAdmin } from '@shared/platform';
import { Landing } from './pages/Landing';
import { SignIn } from './pages/SignIn';
import { Policies } from './pages/Policies';
import { readLastLogin } from './lib/lastLogin';
import type { AccessRole } from '@shared/roles';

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
const MySection = lazy(() => import('./pages/MySection'));
const Sections = lazy(() => import('./pages/Sections'));
const Attendance = lazy(() => import('./pages/Attendance'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));
const ProfileSetup = lazy(() => import('./pages/ProfileSetup'));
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
const Pay = lazy(() => import('./pages/Pay'));
const PayPrint = lazy(() => import('./pages/PayPrint'));
const Section = lazy(() => import('./pages/Section'));
const Mission = lazy(() => import('./pages/Mission'));
const Skills = lazy(() => import('./pages/Skills'));
const Certificate = lazy(() => import('./pages/Certificate'));
const TeamSkills = lazy(() => import('./pages/TeamSkills'));
const Impact = lazy(() => import('./pages/Impact'));
const Penalties = lazy(() => import('./pages/Penalties'));
const Advances = lazy(() => import('./pages/Advances'));
const Feedback = lazy(() => import('./pages/Feedback'));
const OffSchedule = lazy(() => import('./pages/OffSchedule'));
const DailyRating = lazy(() => import('./pages/DailyRating'));
const PromotionCertificates = lazy(() => import('./pages/PromotionCertificates'));
const PublicCertificate = lazy(() => import('./pages/PublicCertificate'));
const Requests = lazy(() => import('./pages/Requests'));
const OwnerConsole = lazy(() => import('./pages/owner/OwnerConsole'));
const TryDemo = lazy(() => import('./pages/TryDemo'));
const Hiring = lazy(() => import('./pages/Hiring'));
const Apply = lazy(() => import('./pages/Apply'));
const CertPreview = lazy(() => import('./pages/CertPreview'));

function Guard({ min, children }: { min: AccessRole; children: ReactNode }) {
  const { can } = useAuth();
  return can(min) ? <>{children}</> : <Empty title="غير مصرح">هذه الصفحة غير متاحة لصلاحيتك.</Empty>;
}

/** Training pages are for staff/captains; management (GM / restaurant manager) is sent to the follow-up dashboard. */
function Learner({ children }: { children: ReactNode }) {
  const { can } = useAuth();
  return can('manager') ? <Navigate to="/manager" replace /> : <>{children}</>;
}

function Routed() {
  const { status, can, user } = useAuth();
  const loc = useLocation();
  // Public certificate check: works signed in or out.
  if (loc.pathname.startsWith('/c/')) return <Suspense fallback={<Spinner />}><Routes><Route path="c/:code" element={<PublicCertificate />} /></Routes></Suspense>;
  // Live demo restaurant: /try or /try/<position> signs this browser into the demo as that position.
  // Job candidate test: public, no account.
  // Support + terms/privacy: public, same page signed in or out.
  if (loc.pathname === '/policies') return <Policies />;
  if (loc.pathname.startsWith('/apply/')) return <Suspense fallback={<Spinner />}><Apply /></Suspense>;
  if (loc.pathname === '/try' || loc.pathname.startsWith('/try/')) return <Suspense fallback={<Spinner />}><TryDemo /></Suspense>;
  if (status === 'loading') return <div className="min-h-dvh grid place-items-center"><Spinner label="جارٍ التحقق من الحساب…" /></div>;
  if (status === 'signed_out') {
    // Staff get a short sign-in screen; the marketing page is only for new restaurant owners on IVRA's own site.
    let joining = false; try { joining = !!sessionStorage.getItem('servio_join'); } catch { /* ignore */ }
    const brandSite = /ivra|brigenza|servioapp|localhost|127\.0\.0\.1/.test(location.hostname);
    if (loc.pathname === '/about' || (!joining && brandSite && !readLastLogin() && loc.pathname !== '/login')) return <Landing />;
    if (joining) return <Landing />;
    return <SignIn onAbout={() => location.assign('/about')} />;
  }
  // The platform owner has his own console (separate from any restaurant); "/" takes him there.
  // ...and when his own test restaurant is closed/suspended/pending, every page takes him to the console instead of the closed screen.
  const ownerBlocked = ['review', 'blocked', 'suspended', 'pending', 'onboarding'].includes(status);
  if (isPlatformAdmin(user?.email) && status !== 'error' && (ownerBlocked || loc.pathname === '/' || loc.pathname.startsWith('/admin'))) {
    return (
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="admin/*" element={<OwnerConsole />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Suspense>
    );
  }
  if (status === 'verify') return <VerifyEmail />;
  if (status === 'onboarding') return <Onboarding />;
  if (status === 'pending') return <Pending />;
  if (status === 'suspended') return <Suspended />;
  if (status === 'review' || status === 'blocked') return <RestaurantClosed review={status === 'review'} />;
  if (status === 'error') return <AuthError />;
  if (isSupervisorOnly(can)) {
    // Supervisors have one job here: upload today's attendance file.
    return (
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="attendance" element={<Attendance />} />
            <Route path="team-skills" element={<TeamSkills />} />
            <Route path="account" element={<Account />} />
            <Route path="pay" element={<Pay />} />
            <Route path="requests" element={<Requests />} />
            <Route path="requests/manage" element={<Requests />} />
            <Route path="off-schedule" element={<OffSchedule />} />
            <Route path="daily-rating" element={<DailyRating />} />
            <Route path="certificates" element={<PromotionCertificates />} />
            <Route path="certificates/:id" element={<PromotionCertificates />} />
            <Route path="advances" element={<Advances />} />
            <Route path="penalties" element={<Penalties />} />
            <Route path="feedback" element={<Feedback />} />
            <Route path="*" element={<Navigate to="/daily-rating" replace />} />
          </Route>
        </Routes>
      </Suspense>
    );
  }
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="payroll/print" element={<Guard min="manager"><PayPrint /></Guard>} />
        <Route element={<Layout />}>
          <Route index element={<Learner><Home /></Learner>} />
          <Route path="menu" element={<Learner><MenuHub /></Learner>} />
          <Route path="menu/flashcards" element={<Learner><Flashcards /></Learner>} />
          <Route path="menu/captain" element={<Learner><CaptainChallenge /></Learner>} />
          <Route path="menu/rush" element={<Learner><RushHour /></Learner>} />
          <Route path="menu/traps" element={<Learner><Traps /></Learner>} />
          <Route path="menu/pos" element={<Learner><PosSimulator /></Learner>} />
          <Route path="menu/reference" element={<MenuReference />} />
          <Route path="menu/listen" element={<Learner><ListenOrder /></Learner>} />
          <Route path="academy/scenarios" element={<Learner><Scenarios /></Learner>} />
          <Route path="promotion" element={<Learner><Promotion /></Learner>} />
          <Route path="checklist" element={<Learner><Checklist /></Learner>} />
          <Route path="weekly" element={<Guard min="supervisor"><WeeklyReport /></Guard>} />
          <Route path="academy" element={<Learner><Academy /></Learner>} />
          <Route path="academy/jobs" element={<Learner><JobDescriptions /></Learner>} />
          <Route path="academy/jobs/:jobId" element={<Learner><JobDescriptions /></Learner>} />
          <Route path="academy/:pathId" element={<Learner><PathPage /></Learner>} />
          <Route path="academy/:pathId/:lessonId" element={<Learner><LessonPage /></Learner>} />
          <Route path="development" element={<Learner><MyDevelopment /></Learner>} />
          <Route path="development/manage" element={<Guard min="supervisor"><ManageDevelopment /></Guard>} />
          <Route path="daily" element={<Learner><Daily /></Learner>} />
          <Route path="daily/history" element={<Learner><DailyHistory /></Learner>} />
          <Route path="mission" element={<Learner><Mission /></Learner>} />
          <Route path="section/:id" element={<Learner><Section /></Learner>} />
          <Route path="skills" element={<Learner><Skills /></Learner>} />
          <Route path="certificate" element={<Learner><Certificate /></Learner>} />
          <Route path="certificates" element={<PromotionCertificates />} />
          <Route path="certificates/preview" element={<Guard min="manager"><CertPreview /></Guard>} />
          <Route path="certificates/:id" element={<PromotionCertificates />} />
          <Route path="hiring" element={<Guard min="manager"><Hiring /></Guard>} />
          <Route path="hiring/:id" element={<Guard min="manager"><Hiring /></Guard>} />
          <Route path="team-skills" element={<Guard min="supervisor"><TeamSkills /></Guard>} />
          <Route path="impact" element={<Guard min="manager"><Impact /></Guard>} />
          <Route path="exams" element={<Learner><Exams /></Learner>} />
          <Route path="exams/take/:sessionId" element={<Learner><TakeExam /></Learner>} />
          <Route path="exams/review" element={<Guard min="supervisor"><ExamReview /></Guard>} />
          <Route path="exams/review/:sessionId" element={<Guard min="supervisor"><ExamReview /></Guard>} />
          <Route path="exams/admin" element={<Guard min="manager"><ExamAdmin /></Guard>} />
          <Route path="questions" element={<Guard min="manager"><QuestionBank /></Guard>} />
          <Route path="evaluate" element={<Guard min="supervisor"><Evaluate /></Guard>} />
          <Route path="manager" element={<Guard min="supervisor"><ManagerDashboard /></Guard>} />
          <Route path="employees" element={<Guard min="manager"><Employees /></Guard>} />
          <Route path="employees/:id" element={<Guard min="supervisor"><EmployeeProfile /></Guard>} />
          <Route path="profile" element={<Learner><EmployeeProfile self /></Learner>} />
          <Route path="kpi" element={<Guard min="manager"><Kpi /></Guard>} />
          <Route path="my-section" element={<MySection />} />
          <Route path="sections" element={<Guard min="manager"><Sections /></Guard>} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="reports" element={<Guard min="manager"><Reports /></Guard>} />
          <Route path="settings" element={<Guard min="manager"><Settings /></Guard>} />
          <Route path="setup/profile" element={<Guard min="gm"><ProfileSetup /></Guard>} />
          <Route path="setup" element={<Guard min="manager"><Restaurant /></Guard>} />
          <Route path="account" element={<Account />} />
          <Route path="pay" element={<Pay />} />
          <Route path="payroll" element={<Guard min="manager"><Pay /></Guard>} />
          <Route path="penalties" element={<Penalties />} />
          <Route path="advances" element={<Advances />} />
          <Route path="off-schedule" element={<OffSchedule />} />
          <Route path="daily-rating" element={<DailyRating />} />
          <Route path="requests" element={<Requests />} />
          <Route path="requests/manage" element={<Guard min="supervisor"><Requests /></Guard>} />
          <Route path="join/*" element={<Navigate to="/" replace />} />
          <Route path="ai" element={<Assistant />} />
          <Route path="feedback" element={<Feedback />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="audit" element={<Guard min="manager"><AuditLog /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export function App() {
  return <AuthProvider><PlatformConfigProvider><ThemeApplier /><Routed /></PlatformConfigProvider></AuthProvider>;
}
