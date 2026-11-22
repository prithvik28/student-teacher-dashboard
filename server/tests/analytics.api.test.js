import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
});
afterAll(() => stopTestDb(mongo));

const byName = (list, name) => list.find((x) => x.name === name);

describe('student analytics (own data only)', () => {
  it('a strong student sees Strong topics and an overall percentage', async () => {
    const { agent } = await signIn(app, 'student1@demo.local');
    const res = await agent.get('/api/analytics/me');
    expect(res.status).toBe(200);
    const maths = res.body.data.subjects.find((s) => s.subjectCode === 'MATH201');
    expect(maths.overall).toEqual({ percentage: 87.5, assessmentCount: 3 });
    expect(byName(maths.topics, 'Matrices')).toMatchObject({ percentage: 95, category: 'strong' });
    expect(maths.trend.map((p) => p.title)).toEqual(['Unit Test 1', 'Unit Test 2', 'Midterm']);
  });

  it('one quiz is never enough to label a topic', async () => {
    const { agent } = await signIn(app, 'student3@demo.local');
    const res = await agent.get('/api/analytics/me');
    const physics = res.body.data.subjects.find((s) => s.subjectCode === 'PHY201');
    expect(physics.topics.every((t) => t.category === 'not_enough_data')).toBe(true);
  });

  it('absence is shown, not counted as zero', async () => {
    const { agent } = await signIn(app, 'student3@demo.local');
    const maths = (await agent.get('/api/analytics/me')).body.data.subjects.find((s) => s.subjectCode === 'MATH201');
    expect(maths.overall).toEqual({ percentage: 48, assessmentCount: 2 });
    expect(byName(maths.topics, 'Derivatives')).toMatchObject({ percentage: 35, category: 'remedial' });
    expect(maths.trend.find((p) => p.title === 'Midterm')).toMatchObject({ absent: true, percentage: null });
  });

  it('the response contains no other student\'s marks', async () => {
    const { agent } = await signIn(app, 'student1@demo.local');
    const body = JSON.stringify((await agent.get('/api/analytics/me')).body);
    expect(body).not.toMatch(/Diya|Kabir|student2|student3/);
  });

  it('teachers cannot use the student endpoint', async () => {
    const { agent } = await signIn(app, 'teacher.maths@demo.local');
    expect((await agent.get('/api/analytics/me')).status).toBe(403);
  });
});

describe('teacher class analytics', () => {
  it('shows class topic averages and who may benefit from support', async () => {
    const { agent } = await signIn(app, 'teacher.maths@demo.local');
    const res = await agent.get(`/api/analytics/classes/${data.classA._id}/subjects/${data.maths._id}`);
    expect(res.status).toBe(200);
    const { topics, students, assessments } = res.body.data;
    expect(byName(topics, 'Limits')).toMatchObject({ percentage: 74, category: 'satisfactory' });
    expect(byName(topics, 'Matrices')).toMatchObject({ percentage: 76, category: 'satisfactory' });
    expect(students.filter((s) => s.mayBenefitFromSupport).map((s) => s.name)).toEqual(['Kabir Demo']);
    expect(byName(students, 'Kabir Demo').supportTopics).toEqual(['Derivatives']);
    expect(assessments.find((a) => a.title === 'Midterm')).toMatchObject({ entered: 3, absent: 1, average: 76.7 });
  });

  it('is refused for a subject the teacher does not teach in that class', async () => {
    const { agent } = await signIn(app, 'teacher.physics@demo.local');
    const res = await agent.get(`/api/analytics/classes/${data.classA._id}/subjects/${data.maths._id}`);
    expect(res.status).toBe(403);
  });

  it('students cannot see class analytics', async () => {
    const { agent } = await signIn(app, 'student1@demo.local');
    const res = await agent.get(`/api/analytics/classes/${data.classA._id}/subjects/${data.maths._id}`);
    expect(res.status).toBe(403);
  });

  it('the dashboard overview lists topics needing attention and flagged students', async () => {
    const { agent } = await signIn(app, 'teacher.maths@demo.local');
    const res = await agent.get('/api/analytics/teacher-overview');
    expect(res.status).toBe(200);
    // Only topics below the "satisfactory" level (60%) need attention.
    expect(res.body.data.topicsNeedingAttention.every((t) => t.percentage < 60)).toBe(true);
    const ma = (await agent.get(`/api/analytics/classes/${data.classA._id}/subjects/${data.maths._id}`)).body.data.topics;
    const expected = ma.filter((t) => ['remedial', 'needs_improvement'].includes(t.category)).map((t) => t.name).sort();
    expect(res.body.data.topicsNeedingAttention.filter((t) => t.className === 'Demo BSc CS – Sem 3 A' && t.subjectName === 'Mathematics').map((t) => t.topic).sort()).toEqual(expected);
    expect(res.body.data.studentsMayBenefit.map((s) => s.name)).toEqual(['Kabir Demo']);
  });
});
