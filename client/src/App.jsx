import { Routes, Route, Navigate } from 'react-router';
import AppShell from './layouts/AppShell.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import StudentDashboard from './pages/student/StudentDashboard.jsx';
import TeacherDashboard from './pages/teacher/TeacherDashboard.jsx';
import ComingSoonPage from './pages/ComingSoonPage.jsx';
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
        <Route path="marks" element={<ComingSoonPage title="My marks" description="Subject-wise and topic-wise marks." milestone={4} />} />
        <Route path="assignments" element={<ComingSoonPage title="Assignments" description="Instructions, deadlines and your submission status." milestone={5} />} />
        <Route path="assistant" element={<ComingSoonPage title="AI doubt assistant" description="Ask academic questions. Answers will be AI-generated and should be checked." milestone={6} />} />
      </Route>

      <Route path="/teacher" element={<ProtectedRoute role="teacher"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<TeacherDashboard />} />
        <Route path="marks" element={<ComingSoonPage title="Enter marks" description="Record assessments and topic-wise marks for your classes." milestone={4} />} />
        <Route path="analytics" element={<ComingSoonPage title="Class analytics" description="Topic patterns and trends across your classes." milestone={4} />} />
        <Route path="assignments" element={<ComingSoonPage title="Assignments" description="Create, publish and close assignments." milestone={5} />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
