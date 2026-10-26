import { useState } from 'react';
import { NavLink, Outlet, Link } from 'react-router';
import { NAVIGATION, ROLE_LABELS } from '../config/navigation.js';

// The frame around every signed-in page: top bar, side menu, and the page itself.
// <Outlet /> is where React Router places the current page.
export default function AppShell({ role }) {
  const [menuOpen, setMenuOpen] = useState(false); // only matters on small screens
  const items = NAVIGATION[role];

  return (
    <div className="shell">
      {/* Lets keyboard users jump past the menu straight to the content */}
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <header className="topbar">
        <button
          type="button"
          className="topbar__menu-btn"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          onClick={() => setMenuOpen((open) => !open)}
        >
          Menu
        </button>
        <span className="topbar__brand">Student–Teacher Dashboard</span>
        <span className="topbar__role">{ROLE_LABELS[role]} preview</span>
      </header>

      <div className="preview-banner" role="note">
        Preview mode: sign-in arrives in Milestone 3. No real or demo records are shown yet.{' '}
        <Link to="/login">Back to login</Link>
      </div>

      <div className="shell__body">
        <nav id="sidebar" className={`sidebar ${menuOpen ? 'sidebar--open' : ''}`} aria-label={`${ROLE_LABELS[role]} menu`}>
          <ul>
            {items.map((item) => (
              <li key={item.path}>
                {/* NavLink adds aria-current="page" and the "active" class to the current page's link */}
                <NavLink to={item.path} onClick={() => setMenuOpen(false)}>
                  {item.label}
                </NavLink>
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
