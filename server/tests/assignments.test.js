import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { AuditLog, Assignment, Submission } from '../src/models/index.js';
import { studentStatus } from '../src/services/assignmentStatus.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let maths;
let physics;
let s1;
let s4; // Class B student

const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString();

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
  maths = await signIn(app, 'teacher.maths@demo.local');
  physics = await signIn(app, 'teacher.physics@demo.local');
  s1 = await signIn(app, 'student1@demo.local');
  s4 = await signIn(app, 'student4@demo.local');
});
afterAll(() => stopTestDb(mongo));

const send = (who, method, url, body) => who.agent[method](url).set('X-CSRF-Token', who.csrf).send(body);
const body = (o = {}) => ({ classId: String(data.classA._id), subjectId: String(data.maths._id), title: 'Chain rule set', instructions: 'Q1–5', dueAt: inDays(3), ...o });

describe('studentStatus (pure)', () => {
  const now = new Date('2026-11-10T00:00:00Z');
  const a = { dueAt: '2026-11-05T00:00:00Z', status: 'published' };
  it('works out each status', () => {
    expect(studentStatus(a, { submittedAt: '2026-11-04T00:00:00Z' }, now)).toBe('submitted');
    expect(studentStatus(a, { submittedAt: '2026-11-06T00:00:00Z' }, now)).toBe('submitted_late');
    expect(studentStatus(a, null, now)).toBe('missed');
    expect(studentStatus({ ...a, dueAt: '2026-11-20T00:00:00Z' }, null, now)).toBe('pending');
    expect(studentStatus({ ...a, dueAt: '2026-11-20T00:00:00Z', status: 'closed' }, null, now)).toBe('missed');
  });
});

describe('teacher: creating and managing assignments', () => {
  it('creates a draft by default and audits it', async () => {
    const res = await send(maths, 'post', '/api/assignments', body());
    expect(res.status).toBe(201);
    expect(res.body.data.assignment.status).toBe('draft');
    expect(await AuditLog.countDocuments({ action: 'assignment.create', entityId: res.body.data.assignment._id })).toBe(1);
  });

  it('refuses to publish with a due date in the past', async () => {
    const res = await send(maths, 'post', '/api/assignments', body({ dueAt: inDays(-1), publish: true }));
    expect(res.status).toBe(400);
    expect(res.body.error.fields.dueAt).toMatch(/future/);
  });

  it.each([
    ['an empty title', { title: ' ' }],
    ['a bad date', { dueAt: '5 Nov' }],
    ['very long instructions', { instructions: 'x'.repeat(5001) }],
    ['an unknown field', { status: 'closed' }],
  ])('rejects %s', async (_l, o) => {
    expect((await send(maths, 'post', '/api/assignments', body(o))).status).toBe(400);
  });

  it('refuses a teacher who does not teach that subject in that class', async () => {
    expect((await send(physics, 'post', '/api/assignments', body())).status).toBe(403);
  });

  it('students cannot create assignments', async () => {
    expect((await send(s1, 'post', '/api/assignments', body())).status).toBe(403);
  });

  it('draft -> publish -> close, with the right refusals along the way', async () => {
    const id = (await send(maths, 'post', '/api/assignments', body({ title: 'Lifecycle' }))).body.data.assignment._id;
    expect((await send(maths, 'post', `/api/assignments/${id}/close`)).status).toBe(409); // can't close a draft
    expect((await send(maths, 'post', `/api/assignments/${id}/publish`)).status).toBe(200);
    expect((await send(maths, 'post', `/api/assignments/${id}/publish`)).status).toBe(409); // already published
    expect((await send(maths, 'delete', `/api/assignments/${id}`)).status).toBe(409); // only drafts can be deleted
    expect((await send(maths, 'post', `/api/assignments/${id}/close`)).status).toBe(200);
    expect((await send(maths, 'patch', `/api/assignments/${id}`, { title: 'New' })).status).toBe(409); // closed = frozen
    expect(await AuditLog.countDocuments({ entityId: id })).toBe(3); // create, publish, close
  });

  it('a draft can be edited and deleted', async () => {
    const id = (await send(maths, 'post', '/api/assignments', body({ title: 'Temp' }))).body.data.assignment._id;
    const edit = await send(maths, 'patch', `/api/assignments/${id}`, { title: 'Temp 2' });
    expect(edit.body.data.assignment.title).toBe('Temp 2');
    expect((await send(maths, 'delete', `/api/assignments/${id}`)).status).toBe(200);
    expect(await Assignment.findById(id)).toBeNull();
  });

  it('another teacher cannot see submissions, edit, publish or close it', async () => {
    const id = String(data.assignments.derivatives._id);
    expect((await physics.agent.get(`/api/assignments/${id}/submissions`)).status).toBe(403);
    expect((await send(physics, 'patch', `/api/assignments/${id}`, { title: 'x' })).status).toBe(403);
    expect((await send(physics, 'post', `/api/assignments/${id}/close`)).status).toBe(403);
  });

  it('changes need the CSRF header', async () => {
    expect((await maths.agent.post('/api/assignments').send(body())).status).toBe(403);
  });

  it('the submissions list shows on-time, late and missed', async () => {
    const res = await maths.agent.get(`/api/assignments/${data.assignments.limits._id}/submissions`);
    expect(res.status).toBe(200);
    expect(res.body.data.students.map((s) => [s.name, s.status])).toEqual([
      ['Aarav Demo', 'submitted'], ['Diya Demo', 'submitted_late'], ['Kabir Demo', 'missed'],
    ]);
  });

  it('the teacher list only has their own pairs, with counts', async () => {
    const res = await physics.agent.get('/api/assignments');
    expect(res.body.data.assignments.map((a) => a.title)).toEqual(['Lab report: Kinematics']);
    expect(res.body.data.assignments[0]).toMatchObject({ submitted: 1, late: 0, studentCount: 3 });
  });
});

describe('student: seeing and submitting', () => {
  it('sees published and closed work in their classes, never drafts', async () => {
    const res = await s1.agent.get('/api/assignments/mine');
    expect(res.status).toBe(200);
    const titles = res.body.data.assignments.map((a) => a.title);
    expect(titles).toContain('Derivatives practice set');
    expect(titles).toContain('Limits worksheet');
    expect(titles).not.toContain('Integrals mini project');
    expect(res.body.data.assignments.find((a) => a.title === 'Lab report: Kinematics').status).toBe('submitted');
  });

  it('a draft looks like "not found" to students', async () => {
    expect((await s1.agent.get(`/api/assignments/mine/${data.assignments.integralsDraft._id}`)).status).toBe(404);
  });

  it('a student from another class is refused', async () => {
    expect((await s4.agent.get(`/api/assignments/mine/${data.assignments.derivatives._id}`)).status).toBe(403);
    expect((await send(s4, 'put', `/api/assignments/mine/${data.assignments.derivatives._id}/submission`, { note: 'hi' })).status).toBe(403);
  });

  it('submits, re-submits (one record), and is audited', async () => {
    const url = `/api/assignments/mine/${data.assignments.derivatives._id}/submission`;
    const first = await send(s1, 'put', url, { note: 'Done', link: 'https://example.com/work' });
    expect(first.status).toBe(200);
    expect(first.body.data.status).toBe('submitted');
    await send(s1, 'put', url, { note: 'Fixed Q3' });
    expect(await Submission.countDocuments({ assignment: data.assignments.derivatives._id, student: data.s1._id })).toBe(1);
    expect(await AuditLog.countDocuments({ action: /submission\./, actor: data.s1._id })).toBe(2);
  });

  it('rejects unsafe links (e.g. javascript:)', async () => {
    const res = await send(s1, 'put', `/api/assignments/mine/${data.assignments.derivatives._id}/submission`, { link: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
  });

  it('cannot submit to a closed assignment', async () => {
    const res = await send(s1, 'put', `/api/assignments/mine/${data.assignments.limits._id}/submission`, { note: 'late again' });
    expect(res.status).toBe(409);
  });

  it('teachers cannot use student routes', async () => {
    expect((await maths.agent.get('/api/assignments/mine')).status).toBe(403);
  });
});
