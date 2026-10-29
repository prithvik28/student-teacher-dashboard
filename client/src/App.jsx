import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router';
import AppShell from './layouts/AppShell.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import StudentDashboard from './pages/student/StudentDashboard.jsx';
import TeacherDashboard from './pages/teacher/TeacherDashboard.jsx';
import EnterMarksPage from './pages/teacher/EnterMarksPage.jsx';
import TeacherAssignmentsPage from './pages/teacher/AssignmentsPage.jsx';
import StudentAssignmentsPage from './pages/student/AssignmentsPage.jsx';
import AssignmentDetailPage from './pages/student/AssignmentDetailPage.jsx';
import AssistantPage from './pages/student/AssistantPage.jsx';
import StudentAttendancePage from './pages/student/AttendancePage.jsx';
import StudyPlanPage from './pages/student/StudyPlanPage.jsx';
import TeacherAttendancePage from './pages/teacher/AttendancePage.jsx';
import AtRiskPage from './pages/teacher/AtRiskPage.jsx';
import StudentDetailPage from './pages/teacher/StudentDetailPage.jsx';

// Pages with charts are loaded only when opened ("code splitting"), so the login page stays small and fast.
const AnalyticsPage = lazy(() => import('./pages/teacher/AnalyticsPage.jsx'));
const MarksPage = lazy(() => import('./pages/student/MarksPage.jsx'));
const withLoading = (el) => <Suspense fallback={<p role="status">Loading…</p>}>{el}</Suspense>;
import StatusPage from './pages/StatusPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { useAuth, homePathFor } from './auth/AuthContext.jsx';

function HomeRedirect() {
  const { user, checking } = useAuth();
  if (checking) return <p className="container" role="status">Loading…</p>;
  return <Navigate to={user ? homePathFor(user) : '/login'} replace />;
}

// The "map" of the app: which URL shows which page.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/status" element={<StatusPage />} />

      <Route path="/student" element={<ProtectedRoute role="student"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboard />} />
        <Route path="marks" element={withLoading(<MarksPage />)} />
        <Route path="assignments" element={<StudentAssignmentsPage />} />
        <Route path="assignments/:id" element={<AssignmentDetailPage />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="attendance" element={<StudentAttendancePage />} />
        <Route path="study-plan" element={<StudyPlanPage />} />
      </Route>

      <Route path="/teacher" element={<ProtectedRoute role="teacher"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<TeacherDashboard />} />
        <Route path="marks" element={<EnterMarksPage />} />
        <Route path="analytics" element={withLoading(<AnalyticsPage />)} />
        <Route path="assignments" element={<TeacherAssignmentsPage />} />
        <Route path="attendance" element={<TeacherAttendancePage />} />
        <Route path="at-risk" element={<AtRiskPage />} />
        <Route path="students/:id" element={<StudentDetailPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
