import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, signedOut, me } from './test/mockApi.js';

afterEach(() => vi.restoreAllMocks());
const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
const ok = (data) => [200, { success: true, data }];
const adminUser = { _id: 'a1', name: 'Admin Demo', email: 'admin@demo.local', role: 'admin', isDemo: true };

async function signInAsAdminMode(email) {
  renderAt('/login');
  await userEvent.click(await screen.findByRole('button', { name: 'Admin Login' }));
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.type(screen.getByLabelText('Password'), 'test-only-pass1');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in as admin' }));
}

describe('Admin Login button', () => {
  it('switches to admin mode with instructions; Student/Teacher tabs still work', async () => {
    mockApi({ 'GET /auth/me': signedOut });
    renderAt('/login');
    const adminBtn = await screen.findByRole('button', { name: 'Admin Login' });
    expect(adminBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Student' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(adminBtn);
    expect(adminBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Student' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('note', { name: 'Admin login' })).toHaveTextContent(/administrator account/);
    expect(screen.getByLabelText('Email')).toHaveAttribute('placeholder', 'admin@school.edu');

    await userEvent.click(screen.getByRole('button', { name: 'Teacher' }));
    expect(adminBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('note', { name: 'Admin login' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('uses the normal login request (no role sent) and opens Manage students for a real admin', async () => {
    let sent;
    mockApi({
      'GET /auth/me': signedOut,
      'POST /auth/login': (opts) => { sent = JSON.parse(opts.body); return me(adminUser); },
      'GET /admin/classes': ok({ classes: [] }),
      'GET /admin/students': ok({ students: [] }),
    });
    await signInAsAdminMode('admin@demo.local');
    expect(await screen.findByRole('heading', { name: 'Manage students' })).toBeInTheDocument();
    expect(sent).toEqual({ email: 'admin@demo.local', password: 'test-only-pass1' });
  });

  it('choosing Admin never grants admin: a student account goes to the student area', async () => {
    mockApi({
      'GET /auth/me': signedOut,
      'POST /auth/login': () => me(studentUser),
      'GET /me/dashboard': ok({}),
    });
    await signInAsAdminMode('student1@demo.local');
    expect(await screen.findByRole('navigation', { name: 'Student menu' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Manage students' })).toBeNull();
  });
});
