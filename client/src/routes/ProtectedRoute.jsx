import { Navigate, useLocation } from 'react-router';
import { useAuth, homePathFor } from '../auth/AuthContext.jsx';

// Guards a group of pages:
// - still checking -> show a loading message
// - not signed in -> go to /login
// - wrong role -> go to your own dashboard
// This only improves the experience. The SERVER is what actually protects the data.
export default function ProtectedRoute({ role, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking) return <p className="container" role="status">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />; // must pick a new password first
  if (role && user.role !== role) return <Navigate to={homePathFor(user)} replace />;
  return children;
}
