import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, teacherUser, me } from './test/mockApi.js';
import { computeAchievements } from './components/Achievements.jsx';

afterEach(() => vi.restoreAllMocks());
const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
const ok = (data) => [200, { success: true, data }];
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();

describe('branding', () => {
  it('shows BMS PUBLIC SCHOOL in the top bar and never the old name', async () => {
    mockApi({ 'GET /auth/me': me(studentUser) });
    renderAt('/student/notifications');
    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.getAllByText('BMS PUBLIC SCHOOL').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Student–Teacher Dashboard/)).toBeNull();
  });
});

describe('notification centre', () => {
  it('lists notifications and marks one as read', async () => {
    let read = false;
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /notifications?page=1&limit=20': () => ok({ items: [{ id: 'n1', type: 'feedback', title: 'Feedback on Worksheet 9', body: 'Open the assignment.', link: '/student/assignments/a1', read, createdAt: inDays(0) }], total: 1, unreadCount: read ? 0 : 1, page: 1, pages: 1 }),
      'POST /notifications/n1/read': () => { read = true; return ok({}); },
    });
    renderAt('/student/notifications');
    expect(await screen.findByRole('link', { name: 'Feedback on Worksheet 9' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mark read' }));
    expect(await screen.findByText('0 unread')).toBeInTheDocument();
  });
});

describe('teacher remedial learning', () => {
  it('reviews the suggestion and assigns it only to the chosen students', async () => {
    let sent;
    const teaching = { totalClasses: 1, teaching: [{ classId: 'c1', className: 'Class A', subjectId: 's1', subjectName: 'Mathematics', subjectCode: 'MATH201', studentCount: 3, topics: [] }] };
    mockApi({
      'GET /auth/me': me(teacherUser),
      'GET /me/classes': ok(teaching),
      'GET /remedial/overview?classId=c1&subjectId=s1': ok({ subjectName: 'Mathematics', thresholds: {}, groups: [{
        topicId: 't1', topicName: 'Derivatives', recommendation: { title: 'Remedial practice: Derivatives', instructions: '1. Do 10 derivatives.' },
        students: [
          { id: 'st3', name: 'Kabir Demo', rollNumber: 'A03', percentage: 35, assessmentCount: 2, alreadyAssigned: false },
          { id: 'st4', name: 'Isha Demo', rollNumber: 'A04', percentage: 30, assessmentCount: 2, alreadyAssigned: false },
        ] }] }),
      'GET /remedial/progress?classId=c1&subjectId=s1': ok({ items: [] }),
      'POST /remedial/assign': (opts) => { sent = JSON.parse(opts.body); return [201, { success: true, data: { assigned: 1, skipped: 0 } }]; },
    });
    renderAt('/teacher/remedial');
    const group = await screen.findByRole('region', { name: 'Derivatives' });
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Assign to Isha Demo' })); // untick one student
    await userEvent.click(within(group).getByRole('button', { name: /Review suggested practice/ }));
    expect(within(group).getByLabelText('Title')).toHaveValue('Remedial practice: Derivatives');
    await userEvent.click(within(group).getByRole('button', { name: /Approve and assign to 1/ }));
    expect(await within(group).findByText(/Assigned to 1 student/)).toBeInTheDocument();
    expect(sent).toMatchObject({ classId: 'c1', subjectId: 's1', topicId: 't1', studentIds: ['st3'] });
  });
});

describe('study planner', () => {
  it('adds a task for today', async () => {
    let body;
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /study-plan/me': ok({ subjects: [], aiAvailable: false }),
      'POST /study-tasks': (opts) => { body = JSON.parse(opts.body); return [201, { success: true, data: { task: {} } }]; },
    });
    renderAt('/student/study-plan');
    await userEvent.type(await screen.findByLabelText('Add a task'), 'Revise limits');
    await userEvent.click(screen.getByRole('button', { name: /Add$/ }));
    expect(await screen.findByText('Task added.')).toBeInTheDocument();
    expect(body).toMatchObject({ title: 'Revise limits', day: '2026-11-22', minutes: 30, kind: 'study' });
  });
});

describe('profile & settings', () => {
  it('saves notification preferences', async () => {
    let body;
    const profile = { name: 'Aarav Demo', email: 'student1@demo.local', role: 'student', rollNumber: 'A01', phone: '', bio: '', createdAt: inDays(-30), passwordChangedAt: null,
      preferences: { notifyAssignments: true, notifyDeadlines: true, notifyMarks: true, notifyAnnouncements: true, dailyStudyMinutes: 60 } };
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /me/profile': ok({ profile }),
      'PATCH /me/profile': (opts) => { body = JSON.parse(opts.body); return ok({ profile: { ...profile, preferences: { ...profile.preferences, ...body.preferences } } }); },
    });
    renderAt('/student/profile');
    await userEvent.click(await screen.findByRole('switch', { name: /Announcements/ }));
    await userEvent.click(screen.getByRole('button', { name: /Save settings/ }));
    expect(await screen.findByText('Settings saved.')).toBeInTheDocument();
    expect(body.preferences).toMatchObject({ notifyAnnouncements: false, dailyStudyMinutes: 60 });
  });
});

describe('achievements', () => {
  it('are worked out from real data only', () => {
    const list = computeAchievements({ subjects: [{ overall: { percentage: 85 } }], assignments: [], progress: { streakDays: 3, weekDone: 2 }, attendance: { sessions: 10, percentage: 80 } });
    const earned = Object.fromEntries(list.map((a) => [a.id, a.earned]));
    expect(earned).toMatchObject({ 'first-task': true, 'streak-3': true, 'streak-7': false, strong: true, attendance: false, 'on-time': false });
  });
});
