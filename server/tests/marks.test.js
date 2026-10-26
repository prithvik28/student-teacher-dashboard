import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AuditLog, AssessmentResult } from '../src/models/index.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let maths; // { agent, csrf } for teacher.maths (Maths in A + B)
let physics; // teacher.physics (Physics in A only)
let student1;

const topicId = (subject, name) => String(subject.topics.find((t) => t.name === name)._id);

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
  maths = await signIn(app, 'teacher.maths@demo.local');
  physics = await signIn(app, 'teacher.physics@demo.local');
  student1 = await signIn(app, 'student1@demo.local');
});
afterAll(() => stopTestDb(mongo));

function newAssessmentBody(overrides = {}) {
  return {
    classId: String(data.classA._id),
    subjectId: String(data.maths._id),
    title: 'Surprise quiz',
    type: 'quiz',
    date: '2026-10-20',
    topics: [{ topicId: topicId(data.maths, 'Limits'), maxMarks: 5 }, { topicId: topicId(data.maths, 'Matrices'), maxMarks: 10 }],
    ...overrides,
  };
}
const post = (who, body) => who.agent.post('/api/assessments').set('X-CSRF-Token', who.csrf).send(body);
const put = (who, id, body) => who.agent.put(`/api/assessments/${id}/results`).set('X-CSRF-Token', who.csrf).send(body);

describe('creating assessments', () => {
  it('a teacher creates an assessment for a class + subject they teach (and it is audited)', async () => {
    const res = await post(maths, newAssessmentBody());
    expect(res.status).toBe(201);
    expect(res.body.data.assessment).toMatchObject({ title: 'Surprise quiz', totalMax: 15 });
    expect(res.body.data.assessment.topics.map((t) => t.name)).toEqual(['Limits', 'Matrices']);
    expect(await AuditLog.countDocuments({ action: 'assessment.create', entityId: res.body.data.assessment._id })).toBe(1);
  });

  it('needs the CSRF header', async () => {
    const res = await maths.agent.post('/api/assessments').send(newAssessmentBody());
    expect(res.status).toBe(403);
  });

  it('a teacher who teaches the CLASS but not the SUBJECT is refused', async () => {
    const res = await post(physics, newAssessmentBody()); // physics teacher, Class A, but Maths
    expect(res.status).toBe(403);
  });

  it('a student cannot create assessments', async () => {
    const res = await post(student1, newAssessmentBody());
    expect(res.status).toBe(403);
  });

  it.each([
    ['a topic from another subject', { topics: [{ topicId: 'x', maxMarks: 5 }] }],
    ['zero max marks', { topics: [{ topicId: 'TOPIC', maxMarks: 0 }] }],
    ['no topics', { topics: [] }],
    ['a bad date', { date: '20-10-2026' }],
    ['an empty title', { title: '  ' }],
  ])('rejects %s', async (_label, override) => {
    const body = newAssessmentBody(override);
    if (override.topics?.[0]?.topicId === 'x') body.topics[0].topicId = topicId(data.physics, 'Optics');
    if (override.topics?.[0]?.topicId === 'TOPIC') body.topics[0].topicId = topicId(data.maths, 'Limits');
    const res = await post(maths, body);
    expect(res.status).toBe(400);
  });

  it('rejects the same topic twice', async () => {
    const t = topicId(data.maths, 'Limits');
    const res = await post(maths, newAssessmentBody({ topics: [{ topicId: t, maxMarks: 5 }, { topicId: t, maxMarks: 5 }] }));
    expect(res.status).toBe(400);
  });
});

describe('entering marks', () => {
  let assessment;
  let limits;
  let matrices;

  beforeAll(async () => {
    assessment = (await post(maths, newAssessmentBody({ title: 'Marks entry test' }))).body.data.assessment;
    limits = topicId(data.maths, 'Limits');
    matrices = topicId(data.maths, 'Matrices');
  });

  const row = (student, l, m, absent = false) => ({
    studentId: String(student._id),
    absent,
    topicScores: absent ? [] : [{ topicId: limits, obtained: l }, { topicId: matrices, obtained: m }],
  });

  it('the marks sheet lists only students in that class', async () => {
    const res = await maths.agent.get(`/api/assessments/${assessment._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.students.map((s) => s.rollNumber)).toEqual(['A01', 'A02', 'A03']);
  });

  it('saves valid marks, computes totals, and audits each change', async () => {
    const res = await put(maths, assessment._id, { results: [row(data.s1, 4.5, 9), row(data.s2, 0, 10), row(data.s3, 0, 0, true)] });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ saved: 3, unchanged: 0 });
    const r1 = await AssessmentResult.findOne({ assessment: assessment._id, student: data.s1._id });
    expect(r1.total).toBe(13.5);
    expect(r1.percentage).toBe(90);
    expect(await AuditLog.countDocuments({ action: 'result.create' })).toBe(3);
  });

  it('re-saving the same marks changes nothing; editing records before and after', async () => {
    const same = await put(maths, assessment._id, { results: [row(data.s1, 4.5, 9)] });
    expect(same.body.data).toEqual({ saved: 0, unchanged: 1 });
    const edit = await put(maths, assessment._id, { results: [row(data.s1, 5, 9)] });
    expect(edit.body.data.saved).toBe(1);
    const log = await AuditLog.findOne({ action: 'result.update' }).sort({ createdAt: -1 });
    expect(log.before.total).toBe(13.5);
    expect(log.after.total).toBe(14);
  });

  it.each([
    ['marks above the maximum', () => row(data.s1, 6, 9), /cannot be more than 5/],
    ['negative marks', () => row(data.s1, -1, 9), /negative/],
    ['a missing topic', () => ({ studentId: String(data.s1._id), topicScores: [{ topicId: limits, obtained: 3 }] }), /Enter marks for Matrices/],
    ['a student from another class', () => row(data.s4, 1, 1), /not in the class/],
  ])('rejects %s and saves nothing', async (_label, makeRow, message) => {
    const before = await AssessmentResult.countDocuments();
    const res = await put(maths, assessment._id, { results: [row(data.s2, 1, 1), makeRow()] });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body.error)).toMatch(message);
    expect(await AssessmentResult.countDocuments()).toBe(before);
    const s2 = await AssessmentResult.findOne({ assessment: assessment._id, student: data.s2._id });
    expect(s2.total).toBe(10); // the valid row in the same request was NOT saved either
  });

  it('rejects text instead of a number', async () => {
    const bad = row(data.s1, 1, 1);
    bad.topicScores[0].obtained = '5';
    const res = await put(maths, assessment._id, { results: [bad] });
    expect(res.status).toBe(400);
  });

  it('another teacher cannot read or change these marks', async () => {
    expect((await physics.agent.get(`/api/assessments/${assessment._id}`)).status).toBe(403);
    expect((await put(physics, assessment._id, { results: [row(data.s1, 0, 0)] })).status).toBe(403);
  });

  it('a student cannot change marks', async () => {
    expect((await put(student1, assessment._id, { results: [row(data.s1, 5, 10)] })).status).toBe(403);
  });
});

describe('listing assessments', () => {
  it('a teacher sees only their own class + subject pairs', async () => {
    const res = await physics.agent.get('/api/assessments');
    expect(res.status).toBe(200);
    expect(res.body.data.assessments.map((a) => a.title)).toEqual(['Quiz 1']);
    expect(res.body.data.assessments[0]).toMatchObject({ resultsEntered: 3, studentCount: 3 });
  });
});
