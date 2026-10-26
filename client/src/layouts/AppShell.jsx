import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { NAVIGATION, ROLE_LABELS } from '../config/navigation.js';
import { useAuth } from '../auth/AuthContext.jsx';

// The frame around every signed-in page: top bar, side menu, and the page itself.
// <Outlet /> is where React Router places the current page.
export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false); // only matters on small screens
  const items = NAVIGATION[user.role] || [];

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      <a href="#main" className="skip-link">Skip to main content</a>

      <header className="topbar">
        <button type="button" className="topbar__menu-btn" aria-expanded={menuOpen} aria-controls="sidebar"
          onClick={() => setMenuOpen((open) => !open)}>
          Menu
        </button>
        <span className="topbar__brand">Student–Teacher Dashboard</span>
        <span className="topbar__user">
          {user.isDemo && <span className="badge">Demo data</span>}
          <span>{user.name} <span className="muted">({ROLE_LABELS[user.role]})</span></span>
          <button type="button" className="btn btn--secondary btn--small" onClick={handleSignOut}>Sign out</button>
        </span>
      </header>

      <div className="shell__body">
        <nav id="sidebar" className={`sidebar ${menuOpen ? 'sidebar--open' : ''}`} aria-label={`${ROLE_LABELS[user.role]} menu`}>
          <ul>
            {items.map((item) => (
              <li key={item.path}>
                {/* NavLink adds aria-current="page" and the "active" class to the current page's link */}
                <NavLink to={item.path} onClick={() => setMenuOpen(false)}>{item.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <main id="main" className="content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
