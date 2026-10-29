import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { Assignment } from '../src/models/index.js';
import { atRiskReasons } from '../src/services/atRiskService.js';
import { atRiskConfig } from '../src/config/analytics.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let maths;
let physics;
let s1;

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
  maths = await signIn(app, 'teacher.maths@demo.local');
  physics = await signIn(app, 'teacher.physics@demo.local');
  s1 = await signIn(app, 'student1@demo.local');
});
afterAll(() => stopTestDb(mongo));

describe('atRiskReasons (pure)', () => {
  const ok = { overall: { percentage: 70, assessmentCount: 3 }, trend: [{ percentage: 70 }, { percentage: 72 }], attendance: { sessions: 10, percentage: 90 }, missed: 0 };
  const codes = (input) => atRiskReasons({ ...ok, ...input }).reasons.map((r) => r.code);

  it('no reasons for a student doing fine', () => {
    expect(atRiskReasons(ok)).toMatchObject({ reasons: [], severity: 0 });
  });

  it('low overall score (needs 2+ assessments)', () => {
    expect(codes({ overall: { percentage: 35, assessmentCount: 2 } })).toEqual(['low_score']);
    expect(codes({ overall: { percentage: 35, assessmentCount: 1 } })).toEqual([]);
    expect(codes({ overall: { percentage: atRiskConfig.lowScoreBelow, assessmentCount: 2 } })).toEqual([]); // the line itself is not "below"
  });

  it('falling trend: latest 15+ points below the earlier average', () => {
    expect(codes({ trend: [{ percentage: 80 }, { percentage: 70 }, { percentage: 60 }] })).toEqual(['falling_trend']); // 75 - 60 = 15
    expect(codes({ trend: [{ percentage: 80 }, { percentage: 70 }, { percentage: 61 }] })).toEqual([]);
    expect(codes({ trend: [{ percentage: 80 }, { percentage: null }, { percentage: 50 }] })).toEqual(['falling_trend']); // absences skipped
  });

  it('low attendance only after enough classes are marked', () => {
    expect(codes({ attendance: { sessions: 10, percentage: 74.9 } })).toEqual(['low_attendance']);
    expect(codes({ attendance: { sessions: 2, percentage: 50 } })).toEqual([]);
  });

  it('2+ missed assignments', () => {
    expect(codes({ missed: 2 })).toEqual(['missed_assignments']);
    expect(codes({ missed: 1 })).toEqual([]);
  });

  it('adds up severity and orders the badges by weight', () => {
    const v = atRiskReasons({ ...ok, overall: { percentage: 30, assessmentCount: 3 }, missed: 3, attendance: { sessions: 10, percentage: 60 } });
    expect(v.reasons.map((r) => r.code)).toEqual(['low_score', 'low_attendance', 'missed_assignments']);
    expect(v.severity).toBe(8);
    expect(v.level).toBe('high');
  });
});

describe('GET /api/analytics/at-risk', () => {
  it("lists students in the teacher's own sections with reasons", async () => {
    const res = await maths.agent.get('/api/analytics/at-risk');
    expect(res.status).toBe(200);
    const kabir = res.body.data.students.find((s) => s.studentId === String(data.s3._id) && s.subjectName === 'Mathematics');
    expect(kabir.reasons.map((r) => r.code)).toEqual(['low_attendance']); // 2 of 4 Maths classes
    expect(kabir.attendance).toBe(50);
    expect(res.body.data.students.find((s) => s.studentId === String(data.s1._id))).toBeUndefined(); // Aarav is fine
  });

  it('2+ missed assignments add a reason and move the student up the list', async () => {
    // Kabir already missed the closed Limits worksheet; one more closed assignment he did not submit:
    await Assignment.create({ class: data.classA._id, subject: data.maths._id, createdBy: data.mathsTeacher._id, title: 'Extra sheet', status: 'closed', dueAt: new Date(Date.now() - 86400000), closedAt: new Date() });
    const res = await maths.agent.get('/api/analytics/at-risk');
    const first = res.body.data.students[0];
    expect(first.studentId).toBe(String(data.s3._id));
    expect(first.reasons.map((r) => r.code)).toEqual(['low_attendance', 'missed_assignments']);
    expect(first.level).toBe('high');
    // Sorted by severity, highest first
    const sev = res.body.data.students.map((s) => s.severity);
    expect([...sev].sort((a, b) => b - a)).toEqual(sev);
  });

  it("a teacher NEVER sees another teacher's sections or subjects", async () => {
    const res = await physics.agent.get('/api/analytics/at-risk');
    expect(res.status).toBe(200);
    const classBStudents = [data.s4, data.s5, data.s6, data.disabled].map((s) => String(s._id));
    expect(res.body.data.students.length).toBeGreaterThan(0); // Diya: 1 of 3 Physics classes missed
    for (const s of res.body.data.students) {
      expect(s.subjectName).toBe('Physics');
      expect(s.classId).toBe(String(data.classA._id));
      expect(classBStudents).not.toContain(s.studentId);
    }
    expect(res.body.data.pairsChecked).toBe(1);
  });

  it('asking for a section or subject you do not teach is refused', async () => {
    expect((await physics.agent.get(`/api/analytics/at-risk?classId=${data.classB._id}`)).status).toBe(403);
    expect((await physics.agent.get(`/api/analytics/at-risk?classId=${data.classB._id}&subjectId=${data.maths._id}`)).status).toBe(403);
    expect((await physics.agent.get(`/api/analytics/at-risk?classId=${data.classA._id}&subjectId=${data.maths._id}`)).status).toBe(403);
    const onlyMaths = await physics.agent.get(`/api/analytics/at-risk?subjectId=${data.maths._id}`);
    expect(onlyMaths.body.data.students).toEqual([]); // filter inside their own scope: nothing
  });

  it('filters to one of your own sections', async () => {
    const res = await maths.agent.get(`/api/analytics/at-risk?classId=${data.classB._id}&subjectId=${data.maths._id}`);
    expect(res.status).toBe(200);
    for (const s of res.body.data.students) expect(s.classId).toBe(String(data.classB._id));
    expect(res.body.data.students.find((s) => s.studentId === String(data.disabled._id))).toBeUndefined(); // disabled accounts skipped
  });

  it('students cannot see at-risk lists; bad ids are 400', async () => {
    expect((await s1.agent.get('/api/analytics/at-risk')).status).toBe(403);
    expect((await maths.agent.get('/api/analytics/at-risk?classId=nope')).status).toBe(400);
  });
});
