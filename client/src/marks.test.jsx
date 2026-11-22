import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, teacherUser, me } from './test/mockApi.js';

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

const thresholds = { strongMin: 80, satisfactoryMin: 60, remedialBelow: 40, minAssessments: 2 };

describe('student: My marks', () => {
  it('shows overall, topic categories in words, and absences', async () => {
    mockApi({
      'GET /auth/me': me(studentUser),
      'GET /analytics/me': [200, { success: true, data: { thresholds, subjects: [{
        subjectId: 'm', subjectName: 'Mathematics', subjectCode: 'MATH201',
        overall: { percentage: 48, assessmentCount: 2 },
        topics: [
          { topicId: 'd', name: 'Derivatives', obtained: 7, max: 20, percentage: 35, assessmentCount: 2, category: 'remedial' },
          { topicId: 'l', name: 'Limits', obtained: 6, max: 10, percentage: 60, assessmentCount: 1, category: 'not_enough_data' },
        ],
        trend: [{ assessmentId: 'a1', title: 'Unit Test 1', percentage: 45 }, { assessmentId: 'a3', title: 'Midterm', percentage: null, absent: true }],
        results: [
          { assessmentId: 'a3', title: 'Midterm', date: '2026-10-12T00:00:00Z', absent: true, total: 0, totalMax: 30, percentage: null },
          { assessmentId: 'a1', title: 'Unit Test 1', date: '2026-08-10T00:00:00Z', absent: false, total: 9, totalMax: 20, percentage: 45 },
        ],
      }] } }],
    });
    renderAt('/student/marks');
    expect(await screen.findByRole('heading', { name: /Mathematics/ })).toBeInTheDocument();
    expect(screen.getAllByText('48%').length).toBeGreaterThan(0);
    expect(screen.getByText('Remedial recommended')).toBeInTheDocument();
    expect(screen.getAllByText('Grade C').length).toBeGreaterThan(0);
    expect(screen.getByText('Not enough data yet')).toBeInTheDocument();
    expect(screen.getByText('Absent')).toBeInTheDocument();
    expect(screen.getByText('The trend chart appears after two or more assessments.')).toBeInTheDocument();
  });

  it('shows an honest empty state with no marks', async () => {
    mockApi({ 'GET /auth/me': me(studentUser), 'GET /analytics/me': [200, { success: true, data: { thresholds, subjects: [] } }] });
    renderAt('/student/marks');
    expect(await screen.findByText('No assessment data available yet.')).toBeInTheDocument();
  });
});

const pair = { classId: 'c1', className: 'Class A', subjectId: 's1', subjectName: 'Mathematics', subjectCode: 'MATH201', studentCount: 2,
  topics: [{ id: 't1', name: 'Limits' }, { id: 't2', name: 'Matrices' }] };
const sheet = {
  assessment: { _id: 'a1', title: 'Unit Test 9', date: '2026-10-20T00:00:00Z', totalMax: 15,
    topics: [{ topic: 't1', name: 'Limits', maxMarks: 5 }, { topic: 't2', name: 'Matrices', maxMarks: 10 }] },
  students: [
    { id: 'st1', name: 'Aarav Demo', rollNumber: 'A01', status: 'active', result: null },
    { id: 'st2', name: 'Diya Demo', rollNumber: 'A02', status: 'active', result: null },
  ],
};

function teacherRoutes(extra = {}) {
  return {
    'GET /auth/me': me(teacherUser),
    'GET /me/classes': [200, { success: true, data: { totalClasses: 1, teaching: [pair] } }],
    'GET /assessments?classId=c1&subjectId=s1': [200, { success: true, data: { assessments: [
      { id: 'a1', title: 'Unit Test 9', date: '2026-10-20T00:00:00Z', totalMax: 15, resultsEntered: 0, studentCount: 2, classAverage: null },
    ] } }],
    'GET /assessments/a1': [200, { success: true, data: sheet }],
    ...extra,
  };
}

async function openSheet() {
  renderAt('/teacher/marks');
  await userEvent.selectOptions(await screen.findByLabelText('Class and subject'), 'c1:s1');
  await userEvent.click(await screen.findByRole('button', { name: 'Open marks sheet' }));
  await screen.findByRole('heading', { name: /Unit Test 9/ });
}

describe('teacher: Enter marks', () => {
  it('blocks marks above the maximum without calling the server', async () => {
    const spy = mockApi(teacherRoutes());
    await openSheet();
    await userEvent.type(screen.getByLabelText('Aarav Demo, Limits, out of 5'), '7');
    await userEvent.type(screen.getByLabelText('Aarav Demo, Matrices, out of 10'), '8');
    await userEvent.click(screen.getByRole('button', { name: 'Save marks' }));
    expect(await screen.findByText('Limits: cannot be more than 5.')).toBeInTheDocument();
    expect(spy.mock.calls.some(([, o]) => o?.method === 'PUT')).toBe(false);
  });

  it('asks for every topic unless the student is absent', async () => {
    mockApi(teacherRoutes());
    await openSheet();
    await userEvent.type(screen.getByLabelText('Aarav Demo, Limits, out of 5'), '4');
    await userEvent.click(screen.getByRole('button', { name: 'Save marks' }));
    expect(await screen.findByText('Enter marks for Matrices, or tick Absent.')).toBeInTheDocument();
  });

  it('saves complete rows and absences, skipping blank rows', async () => {
    let sent;
    mockApi(teacherRoutes({
      'PUT /assessments/a1/results': (opts) => {
        sent = JSON.parse(opts.body);
        return [200, { success: true, data: { saved: 2, unchanged: 0 } }];
      },
    }));
    await openSheet();
    await userEvent.type(screen.getByLabelText('Aarav Demo, Limits, out of 5'), '4.5');
    await userEvent.type(screen.getByLabelText('Aarav Demo, Matrices, out of 10'), '9');
    expect(within(screen.getAllByRole('row')[1]).getByText('13.5')).toBeInTheDocument(); // live row total
    await userEvent.click(screen.getByLabelText('Diya Demo absent'));
    expect(screen.getByLabelText('Diya Demo, Limits, out of 5')).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save marks' }));
    expect(await screen.findByText('Saved. 2 changed, 0 unchanged.')).toBeInTheDocument();
    expect(sent).toEqual({ results: [
      { studentId: 'st1', absent: false, topicScores: [{ topicId: 't1', obtained: 4.5 }, { topicId: 't2', obtained: 9 }] },
      { studentId: 'st2', absent: true, topicScores: [] },
    ] });
  });

  it('shows the server error on the right student row', async () => {
    mockApi(teacherRoutes({
      'PUT /assessments/a1/results': [400, { success: false, error: { message: 'Some marks are missing or invalid.', fields: { 'results.0.studentId': 'This student is not in the class.' } } }],
    }));
    await openSheet();
    await userEvent.type(screen.getByLabelText('Diya Demo, Limits, out of 5'), '1');
    await userEvent.type(screen.getByLabelText('Diya Demo, Matrices, out of 10'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Save marks' }));
    const rowDiya = screen.getAllByRole('row')[2];
    expect(await within(rowDiya).findByText('This student is not in the class.')).toBeInTheDocument();
  });

  it('new assessment form requires a title and at least one topic', async () => {
    const spy = mockApi(teacherRoutes());
    renderAt('/teacher/marks');
    await userEvent.selectOptions(await screen.findByLabelText('Class and subject'), 'c1:s1');
    await userEvent.click(await screen.findByRole('button', { name: '+ New assessment' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create and enter marks' }));
    expect(screen.getByText('Enter a title.')).toBeInTheDocument();
    expect(screen.getByText('Choose at least one topic.')).toBeInTheDocument();
    expect(spy.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(false);
  });

  it('creates an assessment with the chosen topics and opens its sheet', async () => {
    let sent;
    mockApi(teacherRoutes({
      'POST /assessments': (opts) => {
        sent = JSON.parse(opts.body);
        return [201, { success: true, data: { assessment: { _id: 'a1' } } }];
      },
    }));
    renderAt('/teacher/marks');
    await userEvent.selectOptions(await screen.findByLabelText('Class and subject'), 'c1:s1');
    await userEvent.click(await screen.findByRole('button', { name: '+ New assessment' }));
    await userEvent.type(screen.getByLabelText('Title'), 'Unit Test 9');
    await userEvent.click(screen.getByLabelText('Matrices'));
    await userEvent.clear(screen.getByLabelText('Max marks for Matrices'));
    await userEvent.type(screen.getByLabelText('Max marks for Matrices'), '20');
    await userEvent.click(screen.getByRole('button', { name: 'Create and enter marks' }));
    expect(await screen.findByRole('button', { name: 'Save marks' })).toBeInTheDocument();
    expect(sent).toMatchObject({ classId: 'c1', subjectId: 's1', title: 'Unit Test 9', type: 'unit_test', topics: [{ topicId: 't2', maxMarks: 20 }] });
  });
});

describe('teacher: Class analytics', () => {
  it('shows topic categories and flagged students', async () => {
    mockApi(teacherRoutes({
      'GET /analytics/classes/c1/subjects/s1': [200, { success: true, data: {
        thresholds,
        topics: [{ topicId: 't1', name: 'Derivatives', percentage: 55, assessmentCount: 2, category: 'needs_improvement' }],
        assessments: [{ id: 'a1', title: 'Unit Test 1', date: '2026-08-10T00:00:00Z', entered: 3, absent: 0, average: 68.3 }],
        students: [{ id: 'st3', name: 'Kabir Demo', rollNumber: 'A03', overall: 48, supportTopics: ['Derivatives'], mayBenefitFromSupport: true }],
      } }],
    }));
    renderAt('/teacher/analytics');
    await userEvent.selectOptions(await screen.findByLabelText('Class and subject'), 'c1:s1');
    expect(await screen.findByText('May benefit from support')).toBeInTheDocument();
    expect(screen.getAllByText('Needs improvement').length).toBeGreaterThanOrEqual(2); // legend + topic badge
    expect(screen.getByText('68.3%')).toBeInTheDocument();
  });
});
