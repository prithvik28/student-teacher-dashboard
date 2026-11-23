import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { NAVIGATION, ROLE_LABELS } from '../config/navigation.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { apiRequest } from '../api/client.js';
import Icon from '../components/ui/Icon.jsx';
import BrandMark from '../components/ui/BrandMark.jsx';

// Only words that start with a letter, so "Admin (demo)" gives "AD", not "A(".
const initials = (name = '') => name.split(/\s+/).map((p) => p.replace(/[^\p{L}]/gu, '')).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

// Other pages call this after reading notifications so the bell's number updates straight away.
export const refreshNotificationCount = () => window.dispatchEvent(new Event('notifications:changed'));

// The frame around every signed-in page: top bar, side menu, and the page itself.
// <Outlet /> is where React Router places the current page.
export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false); // only matters on small screens
  const [unread, setUnread] = useState(0);
  const items = NAVIGATION[user.role] || [];
  const base = `/${user.role}`;

  // Unread notification count: on every page change, every 60 seconds, and when a page says it changed.
  useEffect(() => {
    if (user.role === 'admin') return undefined;
    let cancelled = false;
    const load = () => apiRequest('/notifications?limit=1').then((d) => !cancelled && setUnread(d.unreadCount)).catch(() => {});
    load();
    const timer = setInterval(load, 60000);
    window.addEventListener('notifications:changed', load);
    return () => { cancelled = true; clearInterval(timer); window.removeEventListener('notifications:changed', load); };
  }, [user.role, location.pathname]);

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      <a href="#main" className="skip-link">Skip to main content</a>

      <header className="topbar">
        <button type="button" className="icon-btn topbar__menu-btn" aria-expanded={menuOpen} aria-controls="sidebar" aria-label="Menu"
          onClick={() => setMenuOpen((open) => !open)}>
          <Icon name="menu" />
        </button>
        <Link to={`${base}/${user.role === 'admin' ? 'students' : 'dashboard'}`} className="topbar__brand" style={{ textDecoration: 'none' }}>
          <BrandMark showTagline={false} />
        </Link>
        <span className="topbar__user">
          {user.isDemo && <span className="badge">Demo data</span>}
          {user.role !== 'admin' && (
            <Link to={`${base}/notifications`} className="icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
              <Icon name="bell" />
              {unread > 0 && <span className="dot-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
            </Link>
          )}
          <Link to={`${base}/profile`} className="user-chip">
            <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
            <span className="user-chip__text">
              <span className="user-chip__name">{user.name}</span>
              <span className="user-chip__role">{ROLE_LABELS[user.role]}</span>
            </span>
          </Link>
          <button type="button" className="btn btn--secondary btn--small" onClick={handleSignOut} aria-label="Sign out">
            <Icon name="logout" /> <span className="signout-text">Sign out</span>
          </button>
        </span>
      </header>

      <div className="shell__body">
        <nav id="sidebar" className={`sidebar ${menuOpen ? 'sidebar--open' : ''}`} aria-label={`${ROLE_LABELS[user.role]} menu`}>
          <ul>
            {items.map((item) => (
              <li key={item.path}>
                {/* NavLink adds aria-current="page" and the "active" class to the current page's link */}
                <NavLink to={item.path} onClick={() => setMenuOpen(false)}>
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="sidebar__footer">
            <NavLink to="/change-password" className="btn btn--ghost btn--small btn--block" onClick={() => setMenuOpen(false)}>
              <Icon name="key" /> Change password
            </NavLink>
          </div>
        </nav>

        <main id="main" className="content" tabIndex={-1}>
          <Suspense fallback={<p role="status">Loading…</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
