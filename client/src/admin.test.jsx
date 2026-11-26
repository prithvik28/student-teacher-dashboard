import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, me } from './test/mockApi.js';
import { checkNewPassword } from './pages/auth/ChangePasswordPage.jsx';

afterEach(() => vi.restoreAllMocks());
const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
const ok = (data) => [200, { success: true, data }];
const adminUser = { _id: 'a1', name: 'Admin Demo', email: 'admin@demo.local', role: 'admin', isDemo: true };
const classes = ok({ classes: [{ id: 'c1', name: '2nd Year – Section A', academicYear: '2026-27', students: 2 }] });
const rows = [
  { id: 's1', name: 'Aarav Demo', email: 'student1@demo.local', rollNumber: 'A01', status: 'active', mustChangePassword: false, classId: 'c1', className: '2nd Year – Section A' },
  { id: 's2', name: 'Diya Demo', email: 'student2@demo.local', rollNumber: 'A02', status: 'disabled', mustChangePassword: false, classId: 'c1', className: '2nd Year – Section A' },
];

describe('forced password change', () => {
  it('a student who must change their password is sent to the change page', async () => {
    mockApi({ 'GET /auth/me': me({ ...studentUser, mustChangePassword: true }) });
    renderAt('/student/dashboard');
    expect(await screen.findByRole('heading', { name: 'Choose your own password' })).toBeInTheDocument();
  });

  it('validates and saves, then goes to the dashboard', async () => {
    let sent;
    mockApi({
      'GET /auth/me': me({ ...studentUser, mustChangePassword: true }),
      'POST /auth/change-password': (opts) => { sent = JSON.parse(opts.body); return ok({ user: { ...studentUser, mustChangePassword: false } }); },
      'GET /me/dashboard': ok({}),
    });
    renderAt('/change-password');
    await userEvent.type(await screen.findByLabelText('One-time password'), 'Temp-1234-abcd');
    await userEvent.type(screen.getByLabelText('New password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('New password'));
    await userEvent.type(screen.getByLabelText('New password'), 'MyNewPass123');
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'MyNewPass123');
    await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByRole('navigation', { name: 'Student menu' })).toBeInTheDocument();
    expect(sent).toEqual({ currentPassword: 'Temp-1234-abcd', newPassword: 'MyNewPass123' });
  });

  it('checkNewPassword rules', () => {
    expect(checkNewPassword({ currentPassword: 'a', newPassword: 'abcdefgh', confirm: 'abcdefgh' }).newPassword).toMatch(/letter and one number/);
    expect(checkNewPassword({ currentPassword: 'a', newPassword: 'abcdefg1', confirm: 'x' }).confirm).toBeTruthy();
    expect(checkNewPassword({ currentPassword: 'a', newPassword: 'abcdefg1', confirm: 'abcdefg1' })).toEqual({});
  });
});

describe('admin page', () => {
  it('admin lands on Manage students and sees the list', async () => {
    mockApi({ 'GET /auth/me': me(adminUser), 'GET /admin/classes': classes, 'GET /admin/students': ok({ students: rows }) });
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Manage students' })).toBeInTheDocument();
    expect(await screen.findByText('Aarav Demo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enable Diya Demo' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Manage students' })).toBeInTheDocument();
  });

  it('adds a student and shows the server-made login ID and password once', async () => {
    let sent;
    mockApi({
      'GET /auth/me': me(adminUser), 'GET /admin/classes': classes, 'GET /admin/students': ok({ students: rows }),
      'POST /admin/students': (opts) => { sent = JSON.parse(opts.body); return [201, { success: true, data: { student: { ...rows[0], id: 's9', name: 'New Kid', email: 'newkid256@bmspc.ac.in', studentId: '256' }, tempPassword: 'K7#mP9$vR2@qTw' } }]; },
    });
    renderAt('/admin/students');
    await screen.findByText('Aarav Demo');
    await userEvent.click(screen.getByRole('button', { name: 'Add student' }));
    expect(screen.getByText('Choose a section.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Full name'), 'New Kid');
    expect(screen.queryByLabelText('Email')).toBeNull(); // the server makes the login ID
    await userEvent.type(screen.getByLabelText('Roll number'), 'A44');
    await userEvent.selectOptions(screen.getByLabelText('Section'), 'c1');
    await userEvent.click(screen.getByRole('button', { name: 'Add student' }));
    expect(await screen.findByTestId('temp-password')).toHaveTextContent('K7#mP9$vR2@qTw');
    expect(screen.getByTestId('login-id')).toHaveTextContent('newkid256@bmspc.ac.in');
    expect(sent).toEqual({ name: 'New Kid', rollNumber: 'A44', classId: 'c1' });
  });

  it('resets a password after confirming', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mockApi({
      'GET /auth/me': me(adminUser), 'GET /admin/classes': classes, 'GET /admin/students': ok({ students: rows }),
      'POST /admin/students/s1/reset-password': ok({ student: { ...rows[0], mustChangePassword: false }, tempPassword: 'Rstx-2345-Pqrs' }),
    });
    renderAt('/admin/students');
    await userEvent.click(await screen.findByRole('button', { name: 'Reset password for Aarav Demo' }));
    const notice = await screen.findByTestId('temp-password');
    expect(notice).toHaveTextContent('Rstx-2345-Pqrs');
    expect(within(notice.closest('.alert')).getByText('Password reset.')).toBeInTheDocument();
  });

  it('students cannot open the admin page', async () => {
    mockApi({ 'GET /auth/me': me(studentUser), 'GET /me/dashboard': ok({}) });
    renderAt('/admin/students');
    expect(await screen.findByRole('navigation', { name: 'Student menu' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Manage students' })).toBeNull();
  });
});
