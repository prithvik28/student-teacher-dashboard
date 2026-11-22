import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { reportCardData } from '../src/services/studentPerformanceService.js';
import { gradeFor, scoreBand } from '../src/config/analytics.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let s1;
let maths;
let physics;

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
  s1 = await signIn(app, 'student1@demo.local');
  maths = await signIn(app, 'teacher.maths@demo.local');
  physics = await signIn(app, 'teacher.physics@demo.local');
});
afterAll(() => stopTestDb(mongo));

// Collect the raw bytes (supertest would otherwise try to read the PDF as text).
const binary = (req) =>
  req.buffer(true).parse((res, cb) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(c));
    res.on('end', () => cb(null, Buffer.concat(chunks)));
  });

const expectPdf = (res) => {
  expect(res.status).toBe(200);
  expect(res.headers['content-type']).toMatch(/^application\/pdf/);
  expect(res.headers['content-disposition']).toMatch(/attachment; filename="report-card-A01\.pdf"/);
  expect(res.body.subarray(0, 4).toString()).toBe('%PDF');
  expect(res.body.length).toBeGreaterThan(1000);
};

describe('grade scale and bands', () => {
  it('maps averages to grades', () => {
    expect(gradeFor(95).grade).toBe('O');
    expect(gradeFor(80).grade).toBe('A+');
    expect(gradeFor(74.9).grade).toBe('A');
    expect(gradeFor(40).grade).toBe('C');
    expect(gradeFor(39.9).grade).toBe('F');
    expect(gradeFor(null).grade).toBe('—');
  });
  it('four levels: strong >= 80, satisfactory 60–79.9, needs improvement 40–59.9, remedial < 40', () => {
    expect([scoreBand(80), scoreBand(79.9), scoreBand(60), scoreBand(59.9), scoreBand(40), scoreBand(39.9), scoreBand(null)])
      .toEqual(['strong', 'satisfactory', 'satisfactory', 'needs_improvement', 'needs_improvement', 'remedial', null]);
  });
});

describe('report card PDF', () => {
  it("a student downloads their own report card", async () => {
    expectPdf(await binary(s1.agent.get('/api/students/me/report-card.pdf')));
    expectPdf(await binary(s1.agent.get(`/api/students/${data.s1._id}/report-card.pdf`)));
  });

  it("a student CANNOT download a classmate's report card", async () => {
    const res = await s1.agent.get(`/api/students/${data.s2._id}/report-card.pdf`);
    expect(res.status).toBe(403);
    expect(res.headers['content-type']).toMatch(/json/);
  });

  it('a teacher can download it for a student in their class', async () => {
    expectPdf(await binary(maths.agent.get(`/api/students/${data.s1._id}/report-card.pdf`)));
  });

  it('a teacher CANNOT download it for a student outside their classes', async () => {
    expect((await physics.agent.get(`/api/students/${data.s4._id}/report-card.pdf`)).status).toBe(403);
  });

  it('teachers have no "me" report card; signed-out users get 401; bad ids 400', async () => {
    expect((await maths.agent.get('/api/students/me/report-card.pdf')).status).toBe(403);
    expect((await request(app).get('/api/students/me/report-card.pdf')).status).toBe(401);
    expect((await maths.agent.get('/api/students/nope/report-card.pdf')).status).toBe(400);
  });
});

describe('report card contents', () => {
  it('student version: all subjects, grades, attendance, overall average, weak topics', async () => {
    const d = await reportCardData(data.s3._id);
    expect(d.student).toEqual({ name: 'Kabir Demo', rollNumber: 'A03' });
    expect(d.section).toBe('Demo BSc CS – Sem 3 A');
    expect(d.academicYear).toBe('2026-27');
    expect(d.rows.map((r) => r.subjectName)).toEqual(['Mathematics', 'Physics']);
    const m = d.rows[0];
    expect(m).toMatchObject({ average: 48, grade: 'C', attendance: 50 });
    expect(d.overallAverage).toBe(51.5); // (48 + 55) / 2
    expect(d.weakTopics[0]).toMatchObject({ subjectName: 'Mathematics', name: 'Derivatives', percentage: 35 });
  });

  it("teacher version only includes the teacher's own subject", async () => {
    const d = await reportCardData(data.s1._id, { subjectIds: [String(data.physics._id)] });
    expect(d.rows.map((r) => r.subjectName)).toEqual(['Physics']);
    expect(d.weakTopics.every((t) => t.subjectName === 'Physics')).toBe(true);
  });
});
