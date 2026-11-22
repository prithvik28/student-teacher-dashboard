import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AttendanceRecord, AuditLog } from '../src/models/index.js';
import { todayString, parseDay, tally } from '../src/services/attendanceService.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let maths; // Classes A + B, Mathematics
let physics; // Class A only, Physics
let s1;

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
  maths = await signIn(app, 'teacher.maths@demo.local');
  physics = await signIn(app, 'teacher.physics@demo.local');
  s1 = await signIn(app, 'student1@demo.local');
});
afterAll(() => stopTestDb(mongo));

const pairUrl = (cls, subject) => `/api/attendance/classes/${cls._id}/subjects/${subject._id}`;
const put = (who, url, body) => who.agent.put(url).set('X-CSRF-Token', who.csrf).send(body);
const classAEntries = (overrides = {}) =>
  [data.s1, data.s2, data.s3].map((s) => ({ studentId: String(s._id), status: overrides[String(s._id)] || 'present' }));
const daysFromToday = (n) => {
  const [y, m, d] = todayString().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

describe('attendance helpers (pure)', () => {
  it('parses real days only', () => {
    expect(parseDay('2026-10-05').toISOString()).toBe('2026-10-05T00:00:00.000Z');
    expect(parseDay('2026-02-30')).toBeNull();
    expect(parseDay('5 Oct')).toBeNull();
  });

  it('counts late as attended', () => {
    const t = tally([{ entries: [{ student: 'a', status: 'present' }] }, { entries: [{ student: 'a', status: 'late' }] }, { entries: [{ student: 'a', status: 'absent' }] }]);
    expect(t.get('a')).toMatchObject({ sessions: 3, present: 1, late: 1, absent: 1, percentage: 66.7 });
  });
});

describe('teacher: register', () => {
  it('a new day defaults every student to present', async () => {
    const res = await maths.agent.get(`${pairUrl(data.classA, data.maths)}?date=2026-10-01`);
    expect(res.status).toBe(200);
    expect(res.body.data.saved).toBe(false);
    expect(res.body.data.students.map((s) => [s.rollNumber, s.status])).toEqual([['A01', 'present'], ['A02', 'present'], ['A03', 'present']]);
  });

  it('a saved day shows the saved statuses', async () => {
    const res = await maths.agent.get(`${pairUrl(data.classA, data.maths)}?date=2026-10-05`);
    expect(res.body.data.saved).toBe(true);
    expect(res.body.data.students.find((s) => s.rollNumber === 'A03').status).toBe('absent');
  });

  it('defaults to today when no date is given', async () => {
    const res = await maths.agent.get(pairUrl(data.classA, data.maths));
    expect(res.status).toBe(200);
    expect(res.body.data.date).toBe(todayString());
  });

  it('saves a new day (201) and writes an audit log', async () => {
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: '2026-10-12', entries: classAEntries({ [String(data.s2._id)]: 'late' }) });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ saved: true, created: true, present: 2, late: 1, absent: 0 });
    const rec = await AttendanceRecord.findOne({ class: data.classA._id, subject: data.maths._id, date: new Date('2026-10-12T00:00:00Z') });
    expect(String(rec.teacher)).toBe(String(data.mathsTeacher._id));
    expect(await AuditLog.countDocuments({ action: 'attendance.create', entityId: rec._id })).toBe(1);
  });

  it('saving the same day again updates the same register (upsert), audited with before/after', async () => {
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: '2026-10-12', entries: classAEntries({ [String(data.s3._id)]: 'absent' }) });
    expect(res.status).toBe(200);
    expect(res.body.data.created).toBe(false);
    expect(await AttendanceRecord.countDocuments({ class: data.classA._id, subject: data.maths._id, date: new Date('2026-10-12T00:00:00Z') })).toBe(1);
    const log = await AuditLog.findOne({ action: 'attendance.update' });
    expect(log.before.entries.find((e) => e.student === String(data.s2._id)).status).toBe('late');
    expect(log.after.entries.find((e) => e.student === String(data.s3._id)).status).toBe('absent');
  });

  it('saving identical statuses changes nothing', async () => {
    const before = await AuditLog.countDocuments();
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: '2026-10-12', entries: classAEntries({ [String(data.s3._id)]: 'absent' }) });
    expect(res.status).toBe(200);
    expect(res.body.data.unchanged).toBe(true);
    expect(await AuditLog.countDocuments()).toBe(before);
  });

  it('today is allowed', async () => {
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: todayString(), entries: classAEntries() });
    expect(res.status).toBe(201);
  });
});

describe('teacher: validation', () => {
  it('refuses future dates (save and view)', async () => {
    const tomorrow = daysFromToday(1);
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: tomorrow, entries: classAEntries() });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.date).toMatch(/future/);
    const view = await maths.agent.get(`${pairUrl(data.classA, data.maths)}?date=${tomorrow}`);
    expect(view.status).toBe(400);
  });

  it.each([
    ['an impossible date', { date: '2026-02-30' }, 'date'],
    ['a badly formatted date', { date: '05/10/2026' }, 'date'],
    ['an unknown status', { entries: [{ studentId: 'x', status: 'sick' }] }, 'entries.0.studentId'],
    ['an unknown field', { note: 'hi' }, 'body'],
  ])('rejects %s', async (_l, override, field) => {
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: '2026-10-13', entries: classAEntries(), ...override });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields)).toContain(field);
  });

  it('rejects a bad status value', async () => {
    const entries = classAEntries();
    entries[0].status = 'sick';
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: '2026-10-13', entries });
    expect(res.status).toBe(400);
    expect(res.body.error.fields['entries.0.status']).toMatch(/present, absent or late/);
  });

  it('every enrolled student needs a status', async () => {
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: '2026-10-13', entries: classAEntries().slice(0, 2) });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.entries).toMatch(/1 missing/);
  });

  it('rejects a student who is not enrolled in the class', async () => {
    const entries = [...classAEntries(), { studentId: String(data.s4._id), status: 'present' }];
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: '2026-10-13', entries });
    expect(res.status).toBe(400);
    expect(res.body.error.fields['entries.3.studentId']).toMatch(/not in the class/);
  });

  it('rejects the same student twice', async () => {
    const entries = [...classAEntries(), { studentId: String(data.s1._id), status: 'absent' }];
    const res = await put(maths, pairUrl(data.classA, data.maths), { date: '2026-10-13', entries });
    expect(res.status).toBe(400);
    expect(res.body.error.fields['entries.3.studentId']).toMatch(/twice/);
  });

  it('needs the CSRF header', async () => {
    const res = await maths.agent.put(pairUrl(data.classA, data.maths)).send({ date: '2026-10-13', entries: classAEntries() });
    expect(res.status).toBe(403);
  });
});

describe('permissions', () => {
  it('a teacher cannot mark a class they do not teach', async () => {
    const res = await put(physics, pairUrl(data.classB, data.physics), { date: '2026-10-13', entries: classAEntries() });
    expect(res.status).toBe(403);
  });

  it('a teacher cannot mark another subject in their own class', async () => {
    const res = await put(physics, pairUrl(data.classA, data.maths), { date: '2026-10-13', entries: classAEntries() });
    expect(res.status).toBe(403);
    expect((await physics.agent.get(pairUrl(data.classA, data.maths))).status).toBe(403);
    expect((await physics.agent.get(`${pairUrl(data.classA, data.maths)}/summary`)).status).toBe(403);
  });

  it('students cannot use the teacher endpoints', async () => {
    expect((await s1.agent.get(pairUrl(data.classA, data.maths))).status).toBe(403);
    expect((await put(s1, pairUrl(data.classA, data.maths), { date: '2026-10-13', entries: classAEntries() })).status).toBe(403);
  });

  it('teachers cannot use the student endpoint, and signed-out users get 401', async () => {
    expect((await maths.agent.get('/api/attendance/me')).status).toBe(403);
    expect((await request(app).get('/api/attendance/me')).status).toBe(401);
  });
});

describe('summaries', () => {
  it('section summary: attendance % per student (late counts as attended)', async () => {
    const res = await physics.agent.get(`${pairUrl(data.classA, data.physics)}/summary`);
    expect(res.status).toBe(200);
    expect(res.body.data.sessions).toBe(3);
    const byRoll = Object.fromEntries(res.body.data.students.map((s) => [s.rollNumber, s]));
    expect(byRoll.A01).toMatchObject({ percentage: 100, band: 'strong' });
    expect(byRoll.A02).toMatchObject({ sessions: 3, absent: 1, percentage: 66.7, band: 'satisfactory' });
  });

  it('a student sees only their own attendance, per subject and overall', async () => {
    const res = await s1.agent.get('/api/attendance/me');
    expect(res.status).toBe(200);
    expect(res.body.data.subjects.map((s) => s.subjectName)).toEqual(['Mathematics', 'Physics']);
    expect(res.body.data.subjects.every((s) => s.percentage === 100)).toBe(true);
    expect(res.body.data.overall.sessions).toBeGreaterThanOrEqual(7);
    expect(JSON.stringify(res.body)).not.toContain(String(data.s2._id));
  });
});
