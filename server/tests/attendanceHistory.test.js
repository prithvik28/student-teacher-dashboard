import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AttendanceRecord } from '../src/models/index.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let maths;
let s1;
let s2;

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
  maths = await signIn(app, 'teacher.maths@demo.local');
  s1 = await signIn(app, 'student1@demo.local');
  s2 = await signIn(app, 'student2@demo.local');
});
afterAll(() => stopTestDb(mongo));

const history = (who, qs = '') => who.agent.get(`/api/attendance/me/history${qs}`);

describe('student: date-wise attendance history', () => {
  it('lists every recorded class with its real date, subject and status, newest first', async () => {
    const res = await history(s2);
    expect(res.status).toBe(200);
    const { records, total } = res.body.data;
    expect(total).toBe(records.length);
    expect(records.length).toBeGreaterThan(0);
    for (const r of records) {
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(['present', 'late', 'absent']).toContain(r.status);
      expect(r.subjectName).toBeTruthy();
    }
    const dates = records.map((r) => r.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('matches the existing per-subject summary exactly (same records, no recalculation)', async () => {
    const [summary, hist] = await Promise.all([s2.agent.get('/api/attendance/me'), history(s2)]);
    for (const s of summary.body.data.subjects) {
      const rows = hist.body.data.records.filter((r) => r.subjectId === String(s.subjectId));
      expect(rows.length).toBe(s.sessions);
      expect(rows.filter((r) => r.status === 'present').length).toBe(s.present);
      expect(rows.filter((r) => r.status === 'late').length).toBe(s.late);
      expect(rows.filter((r) => r.status === 'absent').length).toBe(s.absent);
    }
    expect(hist.body.data.total).toBe(summary.body.data.overall.sessions);
  });

  it('filters by subject, month and single date', async () => {
    const all = (await history(s2)).body.data;
    const subjectId = String(data.physics._id);
    const bySubject = (await history(s2, `?subjectId=${subjectId}`)).body.data;
    expect(bySubject.records.length).toBeGreaterThan(0);
    expect(bySubject.records.every((r) => r.subjectId === subjectId)).toBe(true);

    const month = all.months[0];
    expect(all.months).toContain(all.records[0].date.slice(0, 7));
    const byMonth = (await history(s2, `?month=${month}`)).body.data;
    expect(byMonth.records.every((r) => r.date.startsWith(month))).toBe(true);
    expect(byMonth.records.length).toBe(all.records.filter((r) => r.date.startsWith(month)).length);

    const day = all.records[0].date;
    const byDay = (await history(s2, `?date=${day}`)).body.data;
    expect(byDay.records.length).toBeGreaterThan(0);
    expect(byDay.records.every((r) => r.date === day)).toBe(true);
  });

  it('a subject the student does not take returns nothing', async () => {
    const res = await history(s1, `?subjectId=${'0'.repeat(24)}`);
    expect(res.status).toBe(200);
    expect(res.body.data.records).toEqual([]);
  });

  it('only returns the signed-in student\'s own entries', async () => {
    const res = await history(s1);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain(String(data.s2._id));
    expect(body).not.toContain(String(data.s3._id));
  });

  it('rejects bad filters, unknown parameters and other roles', async () => {
    expect((await history(s1, '?month=2026-13')).status).toBe(400);
    expect((await history(s1, '?date=2026-02-30')).status).toBe(400);
    expect((await history(s1, '?studentId=abc')).status).toBe(400);
    expect((await history(maths)).status).toBe(403);
    expect((await request(app).get('/api/attendance/me/history')).status).toBe(401);
  });

  it('is read-only: no attendance records are created or changed', async () => {
    const before = await AttendanceRecord.countDocuments();
    await history(s1);
    await history(s2, '?month=2026-10');
    expect(await AttendanceRecord.countDocuments()).toBe(before);
  });
});
