import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';

// MemoryRouter = a pretend browser address bar, so tests can "visit" any URL.
function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <App />
    </MemoryRouter>,
  );
}

describe('routing', () => {
  it('sends "/" to the login page', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });
  it('shows a not-found page for unknown addresses', () => {
    renderAt('/nope');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('login form', () => {
  it('shows errors when submitted empty', async () => {
    renderAt('/login');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });
  it('is honest that sign-in is not connected yet', async () => {
    renderAt('/login');
    await userEvent.type(screen.getByLabelText('Email'), 'student@college.edu');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('status')).toHaveTextContent('not connected to the server yet');
  });
});

describe('app shell menus', () => {
  it('student menu has student items only, and marks the current page', () => {
    renderAt('/student/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Student menu' });
    expect(within(nav).getByRole('link', { name: 'My marks' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Enter marks' })).toBeNull();
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  });
  it('teacher menu has teacher items only', () => {
    renderAt('/teacher/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Teacher menu' });
    expect(within(nav).getByRole('link', { name: 'Enter marks' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'My marks' })).toBeNull();
  });
  it('shows empty states, not fake numbers', () => {
    renderAt('/student/dashboard');
    expect(screen.getAllByText('No assessment data available yet.').length).toBeGreaterThan(0);
  });
  it('menu button toggles aria-expanded (mobile menu)', async () => {
    renderAt('/teacher/dashboard');
    const btn = screen.getByRole('button', { name: 'Menu' });
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(btn);
    expect(btn).toHaveAttribute('aria-expanded', 'true');
  });
  it('unbuilt pages say so', async () => {
    renderAt('/student/assistant');
    expect(screen.getByText('Planned for Milestone 6.')).toBeInTheDocument();
  });
});
