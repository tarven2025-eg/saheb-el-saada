import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { Spinner, Empty } from './components/ui';
import { Login, Pending, Suspended, AuthError } from './pages/Gate';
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
const EmployeeProfile = lazy(() => import('./pages/employees/EmployeeProfile'));
const Kpi = lazy(() => import('./pages/Kpi'));
const Attendance = lazy(() => import('./pages/Attendance'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));
const Assistant = lazy(() => import('./pages/Assistant'));
const AuditLog = lazy(() => import('./pages/AuditLog'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));

function Guard({ min, children }: { min: AccessRole; children: ReactNode }) {
  const { can } = useAuth();
  return can(min) ? <>{children}</> : <Empty title="غير مصرح">هذه الصفحة غير متاحة لصلاحيتك.</Empty>;
}

function Routed() {
  const { status } = useAuth();
  if (status === 'loading') return <div className="min-h-dvh grid place-items-center"><Spinner label="جارٍ التحقق من الحساب…" /></div>;
  if (status === 'signed_out') return <Login />;
  if (status === 'pending') return <Pending />;
  if (status === 'suspended') return <Suspended />;
  if (status === 'error') return <AuthError />;
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="menu" element={<MenuHub />} />
          <Route path="menu/flashcards" element={<Flashcards />} />
          <Route path="menu/captain" element={<CaptainChallenge />} />
          <Route path="menu/rush" element={<RushHour />} />
          <Route path="menu/traps" element={<Traps />} />
          <Route path="menu/pos" element={<PosSimulator />} />
          <Route path="menu/reference" element={<MenuReference />} />
          <Route path="academy" element={<Academy />} />
          <Route path="academy/jobs" element={<JobDescriptions />} />
          <Route path="academy/jobs/:jobId" element={<JobDescriptions />} />
          <Route path="academy/:pathId" element={<PathPage />} />
          <Route path="academy/:pathId/:lessonId" element={<LessonPage />} />
          <Route path="development" element={<MyDevelopment />} />
          <Route path="development/manage" element={<Guard min="supervisor"><ManageDevelopment /></Guard>} />
          <Route path="exams" element={<Exams />} />
          <Route path="exams/take/:sessionId" element={<TakeExam />} />
          <Route path="exams/review" element={<Guard min="supervisor"><ExamReview /></Guard>} />
          <Route path="exams/review/:sessionId" element={<Guard min="supervisor"><ExamReview /></Guard>} />
          <Route path="exams/admin" element={<Guard min="manager"><ExamAdmin /></Guard>} />
          <Route path="questions" element={<Guard min="manager"><QuestionBank /></Guard>} />
          <Route path="evaluate" element={<Guard min="supervisor"><Evaluate /></Guard>} />
          <Route path="manager" element={<Guard min="supervisor"><ManagerDashboard /></Guard>} />
          <Route path="employees" element={<Guard min="manager"><Employees /></Guard>} />
          <Route path="employees/:id" element={<Guard min="supervisor"><EmployeeProfile /></Guard>} />
          <Route path="profile" element={<EmployeeProfile self />} />
          <Route path="kpi" element={<Guard min="manager"><Kpi /></Guard>} />
          <Route path="attendance" element={<Guard min="manager"><Attendance /></Guard>} />
          <Route path="reports" element={<Guard min="manager"><Reports /></Guard>} />
          <Route path="settings" element={<Guard min="manager"><Settings /></Guard>} />
          <Route path="ai" element={<Assistant />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="audit" element={<Guard min="manager"><AuditLog /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export function App() {
  return <AuthProvider><Routed /></AuthProvider>;
}
