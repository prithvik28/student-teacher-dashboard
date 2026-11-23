import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router';
import AppShell from './layouts/AppShell.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
// Every page inside the app is loaded only when it is first opened ("code splitting"), so the login page
// downloads a small file and opens fast. AppShell shows a loading message while a page's file arrives.
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard.jsx'));
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard.jsx'));
const EnterMarksPage = lazy(() => import('./pages/teacher/EnterMarksPage.jsx'));
const TeacherAssignmentsPage = lazy(() => import('./pages/teacher/AssignmentsPage.jsx'));
const StudentAssignmentsPage = lazy(() => import('./pages/student/AssignmentsPage.jsx'));
const AssignmentDetailPage = lazy(() => import('./pages/student/AssignmentDetailPage.jsx'));
const AssistantPage = lazy(() => import('./pages/student/AssistantPage.jsx'));
const StudentAttendancePage = lazy(() => import('./pages/student/AttendancePage.jsx'));
const StudyPlanPage = lazy(() => import('./pages/student/StudyPlanPage.jsx'));
const TeacherAttendancePage = lazy(() => import('./pages/teacher/AttendancePage.jsx'));
const AtRiskPage = lazy(() => import('./pages/teacher/AtRiskPage.jsx'));
const StudentDetailPage = lazy(() => import('./pages/teacher/StudentDetailPage.jsx'));
const ChangePasswordPage = lazy(() => import('./pages/auth/ChangePasswordPage.jsx'));
const ManageStudentsPage = lazy(() => import('./pages/admin/ManageStudentsPage.jsx'));
const StudentRemedialPage = lazy(() => import('./pages/student/RemedialPage.jsx'));
const TeacherRemedialPage = lazy(() => import('./pages/teacher/RemedialPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/shared/NotificationsPage.jsx'));
const AnnouncementsPage = lazy(() => import('./pages/shared/AnnouncementsPage.jsx'));
const ProfilePage = lazy(() => import('./pages/shared/ProfilePage.jsx'));
const AnalyticsPage = lazy(() => import('./pages/teacher/AnalyticsPage.jsx'));
const MarksPage = lazy(() => import('./pages/student/MarksPage.jsx'));
const withLoading = (el) => <Suspense fallback={<p className="container" role="status">Loading…</p>}>{el}</Suspense>;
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
        <Route path="remedial" element={<StudentRemedialPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="profile" element={<ProfilePage />} />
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
        <Route path="remedial" element={<TeacherRemedialPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="/admin" element={<ProtectedRoute role="admin"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="students" replace />} />
        <Route path="students" element={<ManageStudentsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="/change-password" element={withLoading(<ChangePasswordPage />)} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
