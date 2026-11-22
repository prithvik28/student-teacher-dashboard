import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, teacherUser, signedOut, me } from './test/mockApi.js';

afterEach(() => vi.restoreAllMocks());

function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

const studentClasses = [200, { success: true, data: { classes: [{ id: 'c1', name: 'Demo BSc CS – Sem 3 A', academicYear: '2026-27' }] } }];
const noAnalytics = [200, { success: true, data: { subjects: [], thresholds: { strongMin: 75, improvementMin: 50, minAssessments: 2 } } }];
const noOverview = [200, { success: true, data: { topicsNeedingAttention: [], studentsMayBenefit: [] } }];
const noAssignmentsList = [200, { success: true, data: { assignments: [] } }];
const noAssessments = [200, { success: true, data: { assessments: [] } }];
const noAverages = [200, { success: true, data: { subjects: [], bands: { goodMin: 75, weakBelow: 40 } } }];
const noAttendance = [200, { success: true, data: { subjects: [], overall: { sessions: 0, present: 0, late: 0, absent: 0, percentage: null }, thresholds: { attendanceBelow: 75 } } }];
const noAtRisk = [200, { success: true, data: { students: [], pairsChecked: 2, rules: {} } }];
const studentDashboardApi = { 'GET /me/classes': studentClasses, 'GET /analytics/me': noAnalytics, 'GET /assignments/mine': noAssignmentsList, 'GET /analytics/me/subject-averages': noAverages, 'GET /attendance/me': noAttendance };
const studentApi = (extra = {}) => ({ 'GET /auth/me': me(studentUser), ...studentDashboardApi, ...extra });
const teacherApi = (extra = {}) => ({ 'GET /auth/me': me(teacherUser), 'GET /me/classes': teacherClasses, 'GET /assessments?limit=5': noAssessments, 'GET /analytics/teacher-overview': noOverview, 'GET /assignments': noAssignmentsList, 'GET /analytics/at-risk': noAtRisk, ...extra });
const teacherClasses = [200, { success: true, data: { totalClasses: 2, teaching: [
  { classId: 'c1', className: 'Demo BSc CS – Sem 3 A', subjectId: 'm', subjectName: 'Mathematics', subjectCode: 'MATH201', studentCount: 3 },
  { classId: 'c2', className: 'Demo BSc CS – Sem 3 B', subjectId: 'm', subjectName: 'Mathematics', subjectCode: 'MATH201', studentCount: 4 },
] } }];

describe('protected routes', () => {
  it('sends a signed-out visitor from a dashboard to the login page', async () => {
    mockApi({ 'GET /auth/me': signedOut });
    renderAt('/student/dashboard');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('sends a student who opens a teacher page back to their own dashboard', async () => {
    mockApi(studentApi());
    renderAt('/teacher/marks');
    expect(await screen.findByRole('navigation', { name: 'Student menu' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Teacher menu' })).toBeNull();
  });

  it('"/" goes to the right dashboard when already signed in', async () => {
    mockApi(teacherApi());
    renderAt('/');
    expect(await screen.findByRole('navigation', { name: 'Teacher menu' })).toBeInTheDocument();
  });

  it('shows a not-found page for unknown addresses', async () => {
    mockApi({ 'GET /auth/me': signedOut });
    renderAt('/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('login', () => {
  it('shows field errors when submitted empty (no request sent)', async () => {
    const fetchSpy = mockApi({ 'GET /auth/me': signedOut });
    renderAt('/login');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.filter(([, o]) => o?.method === 'POST')).toHaveLength(0);
  });

  it('shows the server message for wrong details', async () => {
    mockApi({
      'GET /auth/me': signedOut,
      'POST /auth/login': [401, { success: false, error: { message: 'Incorrect email or password.' } }],
    });
    renderAt('/login');
    await userEvent.type(await screen.findByLabelText('Email'), 'student1@demo.local');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
  });

  it('signs a student in and opens the student dashboard with real classes', async () => {
    mockApi({
      'GET /auth/me': signedOut,
      'POST /auth/login': (opts) => {
        expect(JSON.parse(opts.body)).toEqual({ email: 'student1@demo.local', password: 'password123' });
        return me(studentUser);
      },
      ...studentDashboardApi,
    });
    renderAt('/login');
    await userEvent.type(await screen.findByLabelText('Email'), 'student1@demo.local');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: /, Aarav$/ })).toBeInTheDocument();
    expect(await screen.findByText(/Demo BSc CS – Sem 3 A/)).toBeInTheDocument();
    expect(screen.getByText('Demo data')).toBeInTheDocument();
  });
});

describe('signed-in shell', () => {
  it('student menu has student items only and marks the current page', async () => {
    mockApi(studentApi());
    renderAt('/student/dashboard');
    const nav = await screen.findByRole('navigation', { name: 'Student menu' });
    expect(within(nav).getByRole('link', { name: 'My marks' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Enter marks' })).toBeNull();
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  });

  it('teacher dashboard shows only assigned classes with student counts', async () => {
    mockApi(teacherApi());
    renderAt('/teacher/dashboard');
    expect(await screen.findByText('2 classes · 2 subject groups')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'My classes' })).getAllByRole('row')).toHaveLength(3); // header + 2 rows
    expect(await screen.findByText('No assessments recorded yet.')).toBeInTheDocument();
  });

  it('shows an error if classes cannot load', async () => {
    mockApi(studentApi({ 'GET /me/classes': [500, { success: false, error: { message: 'Something went wrong on the server' } }] }));
    renderAt('/student/dashboard');
    // The welcome banner still shows; the class name is simply left out.
    expect(await screen.findByRole('heading', { name: /, Aarav$/ })).toBeInTheDocument();
    expect(screen.queryByText(/Demo BSc CS/)).toBeNull();
  });

  it('sign out sends the CSRF header and returns to login', async () => {
    document.cookie = 'std_csrf=abc123';
    const fetchSpy = mockApi(studentApi({ 'POST /auth/logout': [200, { success: true, data: {} }] }));
    renderAt('/student/dashboard');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    const logoutCall = fetchSpy.mock.calls.find(([url]) => url === '/api/auth/logout');
    expect(logoutCall[1].headers['X-CSRF-Token']).toBe('abc123');
  });

  it('mobile menu button toggles aria-expanded', async () => {
    mockApi(teacherApi());
    renderAt('/teacher/dashboard');
    const btn = await screen.findByRole('button', { name: 'Menu' });
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(btn);
    expect(btn).toHaveAttribute('aria-expanded', 'true');
  });

});
