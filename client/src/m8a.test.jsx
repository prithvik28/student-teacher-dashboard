import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, teacherUser, signedOut, me } from './test/mockApi.js';
import { scoreBand, SCORE_BANDS } from './utils/scoreBand.js';
import { todayInput } from './utils/format.js';
import Score from './components/ui/Score.jsx';
// The SERVER's config, imported directly, to prove both sides use the same thresholds.
import { scoreBands as serverBands, scoreBand as serverScoreBand } from '../../server/src/config/analytics.js';

afterEach(() => vi.restoreAllMocks());
const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
const ok = (data) => [200, { success: true, data }];

describe('scoreBand helper', () => {
  it('four levels: strong >= 80, satisfactory 60–79.9, needs improvement 40–59.9, remedial < 40, null for no data', () => {
    expect(scoreBand(100)).toBe('strong');
    expect(scoreBand(80)).toBe('strong');
    expect(scoreBand(79.9)).toBe('satisfactory');
    expect(scoreBand(60)).toBe('satisfactory');
    expect(scoreBand(59.9)).toBe('needs_improvement');
    expect(scoreBand(40)).toBe('needs_improvement');
    expect(scoreBand(39.9)).toBe('remedial');
    expect(scoreBand(0)).toBe('remedial');
    expect(scoreBand(null)).toBeNull();
    expect(scoreBand(undefined)).toBeNull();
    expect(scoreBand('')).toBeNull();
  });

  it('uses the same thresholds as the server', () => {
    expect(SCORE_BANDS).toEqual(serverBands);
    for (const v of [0, 39.9, 40, 59.9, 60, 79.9, 80, 100, null]) expect(scoreBand(v)).toBe(serverScoreBand(v));
  });

  it('Score shows a hidden level word, never colour alone', () => {
    const { container } = render(<Score value={32} />);
    expect(container.querySelector('.score--remedial')).not.toBeNull();
    expect(screen.getByText('32%')).toBeInTheDocument();
    expect(screen.getByText(', Remedial learning recommended')).toHaveClass('visually-hidden');
  });
});

describe('login page (redesign)', () => {
  it('shows the brand panel with the tagline and the footer text', async () => {
    mockApi({ 'GET /auth/me': signedOut });
    renderAt('/login');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Learn, practise and grow every day' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /open book/ })).toBeInTheDocument();
    expect(screen.queryByText(/SDG/)).toBeNull();
    expect(screen.queryByText(/Student–Teacher Dashboard/)).toBeNull();
    expect(screen.getByText(/BMS PUBLIC SCHOOL · Demo data/)).toBeInTheDocument();
    // Role tabs only change the wording
    await userEvent.click(screen.getByRole('button', { name: 'Teacher' }));
    expect(screen.getByRole('button', { name: 'Teacher' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/Development build/)).toBeNull();
  });

  it('show/hide password toggle', async () => {
    mockApi({ 'GET /auth/me': signedOut });
    renderAt('/login');
    const input = await screen.findByLabelText('Password');
    await userEvent.type(input, 'secret123');
    expect(input).toHaveAttribute('type', 'password');
    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue('secret123'); // toggling never clears what was typed
  });

  it('moves focus to the first invalid field', async () => {
    mockApi({ 'GET /auth/me': signedOut });
    renderAt('/login');
    await userEvent.type(await screen.findByLabelText('Email'), 'student1@demo.local');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveFocus();
  });

  it('shows a clear server error in a live region and a loading state while signing in', async () => {
    let finish;
    mockApi({
      'GET /auth/me': signedOut,
      'POST /auth/login': () => new Promise((resolve) => { finish = resolve; }).then(() => [401, { success: false, error: { message: 'Incorrect email or password.' } }]),
    });
    renderAt('/login');
    await userEvent.type(await screen.findByLabelText('Email'), 'student1@demo.local');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    const busy = await screen.findByRole('button', { name: 'Signing in…' });
    expect(busy).toBeDisabled();
    finish();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Incorrect email or password.');
    expect(alert.closest('[aria-live]')).toHaveAttribute('aria-live', 'assertive');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });
});

const teaching = { totalClasses: 1, teaching: [{ classId: 'c1', className: 'Class A', subjectId: 'm', subjectName: 'Mathematics', subjectCode: 'MATH201', studentCount: 2, topics: [] }] };

describe('teacher: attendance page', () => {
  it('defaults everyone to present, toggles a student, saves with CSRF, and shows a coloured summary', async () => {
    document.cookie = 'std_csrf=tok123';
    let sent;
    const base = '/attendance/classes/c1/subjects/m';
    const fetchSpy = mockApi({
      'GET /auth/me': me(teacherUser),
      'GET /me/classes': ok(teaching),
      [`GET ${base}?date=${todayInput()}`]: ok({ date: todayInput(), today: todayInput(), saved: false, students: [
        { id: 's1', name: 'Aarav Demo', rollNumber: 'A01', status: 'present' },
        { id: 's2', name: 'Diya Demo', rollNumber: 'A02', status: 'present' },
      ] }),
      [`GET ${base}/summary`]: ok({ sessions: 4, lastDate: '2026-10-08', thresholds: { attendanceBelow: 75 }, students: [
        { id: 's1', name: 'Aarav Demo', rollNumber: 'A01', sessions: 4, present: 4, late: 0, absent: 0, percentage: 100 },
        { id: 's2', name: 'Diya Demo', rollNumber: 'A02', sessions: 4, present: 1, late: 0, absent: 3, percentage: 25 },
      ] }),
      [`PUT ${base}`]: (opts) => {
        sent = { body: JSON.parse(opts.body), csrf: opts.headers['X-CSRF-Token'] };
        return [201, { success: true, data: { saved: true, created: true, present: 1, late: 0, absent: 1 } }];
      },
    });
    renderAt('/teacher/attendance');
    await userEvent.selectOptions(await screen.findByLabelText('Class and subject'), 'c1:m');
    expect(await screen.findByText(/Everyone starts as Present/)).toBeInTheDocument();
    const dateInput = screen.getByLabelText('Date');
    expect(dateInput).toHaveValue(todayInput());
    expect(dateInput).toHaveAttribute('max', todayInput()); // no future dates

    const diya = screen.getByRole('group', { name: 'Attendance for Diya Demo' });
    expect(within(diya).getByLabelText('Present')).toBeChecked();
    await userEvent.click(within(diya).getByLabelText('Absent'));
    expect(within(diya).getByLabelText('Absent')).toBeChecked();

    await userEvent.click(screen.getByRole('button', { name: 'Save attendance' }));
    expect(await screen.findByText(/Attendance saved/)).toBeInTheDocument();
    expect(sent.csrf).toBe('tok123');
    expect(sent.body).toEqual({ date: todayInput(), entries: [{ studentId: 's1', status: 'present' }, { studentId: 's2', status: 'absent' }] });

    const summary = screen.getByRole('region', { name: 'Section summary' });
    expect(within(summary).getByText('25%').closest('.score')).toHaveClass('score--remedial');
    expect(within(summary).getByText('100%').closest('.score')).toHaveClass('score--strong');
    expect(fetchSpy).toHaveBeenCalled();
  });
});

describe('student: study plan page', () => {
  const plan = (aiAvailable) => ok({ aiAvailable, bands: { goodMin: 75, weakBelow: 40 }, subjects: [{
    subjectId: 'm', subjectName: 'Mathematics', subjectCode: 'MATH201', average: 48, band: 'needs_improvement',
    topics: [
      { topicId: 'd', name: 'Derivatives', percentage: 35, band: 'weak', focus: 'Start from the basics.', suggestions: ['Do 10 derivatives.', 'Find 5 tangent slopes.', 'Solve 3 rate problems.'] },
      { topicId: 'i', name: 'Integrals', percentage: 50, band: 'average', focus: 'Close the gaps.', suggestions: ['A', 'B', 'C'] },
    ],
  }] });

  it('lists the weakest topics with 3 suggestions each (no AI button in demo mode)', async () => {
    mockApi({ 'GET /auth/me': me(studentUser), 'GET /study-plan/me': plan(false) });
    renderAt('/student/study-plan');
    const topic = await screen.findByRole('heading', { name: /Derivatives/ });
    expect(within(topic).getByText('35%').closest('.score')).toHaveClass('score--remedial');
    expect(screen.getByText('Do 10 derivatives.')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').filter((li) => li.closest('.plan-topic__list'))).toHaveLength(6);
    expect(screen.queryByRole('button', { name: 'Personalise with AI' })).toBeNull();
  });

  it('offers "Personalise with AI" when the server has a key, and shows the answer as plain text', async () => {
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /study-plan/me': plan(true),
      'POST /study-plan/me/personalise': ok({ answer: '<b>Day 1</b>: Derivatives', mode: 'openai' }),
    });
    renderAt('/student/study-plan');
    await userEvent.click(await screen.findByRole('button', { name: 'Personalise with AI' }));
    expect(await screen.findByText('<b>Day 1</b>: Derivatives')).toBeInTheDocument();
  });
});

describe('student: attendance page', () => {
  it('shows overall and per-subject attendance with colour + words', async () => {
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /attendance/me': ok({ thresholds: { attendanceBelow: 75 }, overall: { sessions: 10, present: 6, late: 1, absent: 3, percentage: 70 }, subjects: [
        { subjectId: 'm', subjectName: 'Mathematics', sessions: 5, present: 5, late: 0, absent: 0, percentage: 100 },
        { subjectId: 'p', subjectName: 'Physics', sessions: 5, present: 1, late: 1, absent: 3, percentage: 40 },
      ] }),
      'GET /attendance/me/history': ok({ records: [], total: 0, subjects: [], months: [], filters: {} }),
    });
    renderAt('/student/attendance');
    expect(await screen.findByText('70%')).toBeInTheDocument();
    expect(screen.getByText(/below 75%/)).toBeInTheDocument();
    expect(screen.getByText('40%').closest('.score')).toHaveClass('score--needs_improvement');
    expect(screen.getByRole('list', { name: 'Performance levels' })).toBeInTheDocument();
  });
});

describe('teacher: at-risk page', () => {
  it('shows reasons as badges, sorted as the server sends them, with a link to the student', async () => {
    mockApi({
      'GET /auth/me': me(teacherUser),
      'GET /me/classes': ok(teaching),
      'GET /analytics/at-risk': ok({ pairsChecked: 1, rules: { lowScoreBelow: 40, fallingDrop: 15, attendanceBelow: 75, minAttendanceSessions: 3, missedAssignments: 2 }, students: [
        { studentId: 's3', name: 'Kabir Demo', rollNumber: 'A03', classId: 'c1', className: 'Class A', subjectId: 'm', subjectName: 'Mathematics', overall: 36, latest: 30, attendance: 50, level: 'high', severity: 6,
          reasons: [{ code: 'low_score', label: 'Low marks', detail: 'Overall 36%' }, { code: 'low_attendance', label: 'Low attendance', detail: '50% of 4 classes' }] },
      ] }),
    });
    renderAt('/teacher/at-risk');
    expect(await screen.findByRole('link', { name: 'Kabir Demo' })).toHaveAttribute('href', '/teacher/students/s3');
    const badges = screen.getByRole('list', { name: 'Reasons' });
    expect(within(badges).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Low marks: Overall 36%', 'Low attendance: 50% of 4 classes']);
    expect(screen.getByText('High priority')).toBeInTheDocument();
    expect(screen.getByText(/attendance below 75%/)).toBeInTheDocument();
  });
});
