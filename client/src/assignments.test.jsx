import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, teacherUser, me } from './test/mockApi.js';

afterEach(() => vi.restoreAllMocks());

const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString();

describe('student assignments', () => {
  it('splits To do from submitted/past, with status words', async () => {
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /assignments/mine': [200, { success: true, data: { assignments: [
        { id: 'a1', title: 'Derivatives practice set', subjectName: 'Mathematics', dueAt: inDays(5), status: 'pending', open: true },
        { id: 'a2', title: 'Limits worksheet', subjectName: 'Mathematics', dueAt: inDays(-10), status: 'submitted_late', open: false },
        { id: 'a3', title: 'Old task', subjectName: 'Physics', dueAt: inDays(-3), status: 'missed', open: true },
      ] } }],
    });
    renderAt('/student/assignments');
    // Pending tab first
    const table = await screen.findByRole('table');
    expect(table).toHaveTextContent('Derivatives practice set');
    expect(table).toHaveTextContent('Not submitted yet');
    expect(table).not.toHaveTextContent('Limits worksheet');
    await userEvent.click(screen.getByRole('button', { name: 'Submitted (1)' }));
    expect(screen.getByRole('table')).toHaveTextContent('Submitted late');
    await userEvent.click(screen.getByRole('button', { name: 'Missed (1)' }));
    expect(screen.getByRole('table')).toHaveTextContent('Old task');
  });

  it('submits with a note and link', async () => {
    let sent;
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /assignments/mine/a1': [200, { success: true, data: {
        assignment: { id: 'a1', title: 'Derivatives practice set', instructions: 'Q1-10', dueAt: inDays(5), open: true, subjectName: 'Mathematics', className: 'Class A' },
        submission: null, status: 'pending',
      } }],
      'PUT /assignments/mine/a1/submission': (opts) => { sent = JSON.parse(opts.body); return [200, { success: true, data: { status: 'submitted' } }]; },
    });
    renderAt('/student/assignments/a1');
    await userEvent.type(await screen.findByLabelText('Note to your teacher (optional)'), 'Done');
    await userEvent.type(screen.getByLabelText('Link to your work (optional)'), 'https://example.com/x');
    await userEvent.click(screen.getByRole('button', { name: 'Mark as submitted' }));
    expect(await screen.findByText('Submitted on time.')).toBeInTheDocument();
    expect(sent).toEqual({ note: 'Done', link: 'https://example.com/x' });
  });

  it('blocks unsafe links before sending', async () => {
    const spy = mockApi({
      'GET /auth/me': me(studentUser),
      'GET /assignments/mine/a1': [200, { success: true, data: {
        assignment: { id: 'a1', title: 'T', instructions: '', dueAt: inDays(5), open: true, subjectName: 'M', className: 'A' }, submission: null, status: 'pending',
      } }],
    });
    renderAt('/student/assignments/a1');
    await userEvent.type(await screen.findByLabelText('Link to your work (optional)'), 'javascript:alert(1)');
    await userEvent.click(screen.getByRole('button', { name: 'Mark as submitted' }));
    expect(screen.getByText('Links must start with http:// or https://')).toBeInTheDocument();
    expect(spy.mock.calls.some(([, o]) => o?.method === 'PUT')).toBe(false);
  });

  it('a closed assignment shows no form', async () => {
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /assignments/mine/a2': [200, { success: true, data: {
        assignment: { id: 'a2', title: 'Limits worksheet', instructions: '', dueAt: inDays(-10), open: false, subjectName: 'M', className: 'A' },
        submission: null, status: 'missed',
      } }],
    });
    renderAt('/student/assignments/a2');
    expect(await screen.findByText('This assignment is closed. Submissions are no longer accepted.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as submitted' })).toBeNull();
  });
});

const pair = { classId: 'c1', className: 'Class A', subjectId: 's1', subjectName: 'Mathematics', subjectCode: 'MATH201', studentCount: 3, topics: [] };

describe('teacher assignments', () => {
  const base = () => ({
    'GET /auth/me': me(teacherUser),
    'GET /me/classes': [200, { success: true, data: { totalClasses: 1, teaching: [pair] } }],
    'GET /assignments?classId=c1&subjectId=s1': [200, { success: true, data: { assignments: [] } }],
  });

  it('new assignment: validates, then sends the right data', async () => {
    let sent;
    mockApi({
      ...base(),
      'POST /assignments': (opts) => { sent = JSON.parse(opts.body); return [201, { success: true, data: { assignment: { _id: 'n1' } } }]; },
      'GET /assignments/n1/submissions': [200, { success: true, data: { assignment: { _id: 'n1', title: 'Chain rule', status: 'published', dueAt: inDays(3), instructions: '' }, students: [] } }],
    });
    renderAt('/teacher/assignments');
    await userEvent.selectOptions(await screen.findByLabelText('Class and subject'), 'c1:s1');
    await userEvent.click(await screen.findByRole('button', { name: '+ New assignment' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create assignment' }));
    expect(screen.getByText('Enter a title.')).toBeInTheDocument();
    expect(screen.getByText('Choose a due date and time.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Title'), 'Chain rule');
    await userEvent.type(screen.getByLabelText('Due date and time'), '2099-01-15T17:30');
    await userEvent.click(screen.getByLabelText(/Publish now/));
    await userEvent.click(screen.getByRole('button', { name: 'Create assignment' }));
    expect(await screen.findByRole('heading', { name: /Chain rule/ })).toBeInTheDocument();
    expect(sent).toMatchObject({ classId: 'c1', subjectId: 's1', title: 'Chain rule', publish: true });
    expect(new Date(sent.dueAt).getTime()).toBe(new Date('2099-01-15T17:30').getTime());
  });

  it('shows submissions with on-time, late and missed, and can close', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    let closed = false;
    mockApi({
      ...base(),
      'GET /assignments?classId=c1&subjectId=s1': [200, { success: true, data: { assignments: [
        { id: 'a1', title: 'Limits worksheet', status: 'published', dueAt: inDays(-1), submitted: 2, late: 1, studentCount: 3 },
      ] } }],
      'GET /assignments/a1/submissions': () => [200, { success: true, data: {
        assignment: { _id: 'a1', title: 'Limits worksheet', status: closed ? 'closed' : 'published', dueAt: inDays(-1), instructions: 'Q1-8' },
        students: [
          { id: 'x1', rollNumber: 'A01', name: 'Aarav Demo', status: 'submitted', submittedAt: inDays(-2), note: 'Done', link: '' },
          { id: 'x2', rollNumber: 'A02', name: 'Diya Demo', status: 'submitted_late', submittedAt: inDays(-0.5), note: '', link: 'https://example.com/d' },
          { id: 'x3', rollNumber: 'A03', name: 'Kabir Demo', status: 'missed', submittedAt: null, note: '', link: '' },
        ],
      } }],
      'POST /assignments/a1/close': () => { closed = true; return [200, { success: true, data: {} }]; },
    });
    renderAt('/teacher/assignments');
    await userEvent.selectOptions(await screen.findByLabelText('Class and subject'), 'c1:s1');
    expect(await screen.findByText('2 / 3 (1 late)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByText('2 of 3 submitted · 1 late · 1 missed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open link' })).toHaveAttribute('rel', 'noopener noreferrer');
    await userEvent.click(screen.getByRole('button', { name: 'Close submissions' }));
    expect(await screen.findByText('Closed. No more submissions.')).toBeInTheDocument();
    expect(await screen.findByText('Closed')).toBeInTheDocument();
  });
});
