import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, me } from './test/mockApi.js';

afterEach(() => vi.restoreAllMocks());
const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
const ok = (data) => [200, { success: true, data }];

const subjects = [{ subjectId: 'm', subjectName: 'Mathematics', subjectCode: 'MATH' }, { subjectId: 'p', subjectName: 'Physics', subjectCode: 'PHY' }];
const rows = [
  { id: 'r3', date: '2026-11-02', subjectId: 'p', subjectName: 'Physics', status: 'absent' },
  { id: 'r2', date: '2026-10-30', subjectId: 'm', subjectName: 'Mathematics', status: 'late' },
  { id: 'r1', date: '2026-10-29', subjectId: 'm', subjectName: 'Mathematics', status: 'present' },
];
const summary = ok({ thresholds: { attendanceBelow: 75 }, overall: { sessions: 3, present: 1, late: 1, absent: 1, percentage: 66.7 }, subjects: [
  { subjectId: 'm', subjectName: 'Mathematics', sessions: 2, present: 1, late: 1, absent: 0, percentage: 100 },
  { subjectId: 'p', subjectName: 'Physics', sessions: 1, present: 0, late: 0, absent: 1, percentage: 0 },
] });
const hist = (records) => ok({ records, total: records.length, subjects, months: ['2026-11', '2026-10'], filters: {} });

describe('student: attendance history', () => {
  it('keeps the summary and adds a dated history table, newest first', async () => {
    mockApi({ 'GET /auth/me': me(studentUser), 'GET /attendance/me': summary, 'GET /attendance/me/history': hist(rows) });
    renderAt('/student/attendance');
    expect(await screen.findByText('66.7%')).toBeInTheDocument(); // existing summary still there
    expect(screen.getByRole('heading', { name: 'By subject' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: /Attendance history/ });
    const body = within(table).getAllByRole('row').slice(1).map((r) => r.textContent);
    expect(body).toEqual(['Mon, 2 Nov 2026PhysicsAbsent', 'Fri, 30 Oct 2026MathematicsLate', 'Thu, 29 Oct 2026MathematicsPresent']);
    expect(screen.getByText('3 classes recorded.')).toBeInTheDocument();
  });

  it('filters by subject and month through the API', async () => {
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /attendance/me': summary,
      'GET /attendance/me/history': hist(rows),
      'GET /attendance/me/history?subjectId=m': hist(rows.slice(1)),
      'GET /attendance/me/history?subjectId=m&month=2026-11': hist([]),
    });
    renderAt('/student/attendance');
    await screen.findByRole('table', { name: /Attendance history/ });
    await userEvent.selectOptions(screen.getByLabelText('Subject'), 'm');
    expect(await screen.findByText('2 classes match your filters.')).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: /Attendance history/ })).queryByText('Physics')).toBeNull();
    expect(screen.getByRole('option', { name: 'October 2026' })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Month'), '2026-11');
    expect(await screen.findByText('No attendance recorded for these filters.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('3 classes recorded.')).toBeInTheDocument();
  });
});
