import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { STUDY_TEMPLATES } from '../src/config/studyPlanTemplates.js';
import { SUBJECTS } from '../scripts/courseData.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let s1;
let s3;
let maths;
let physics;


beforeAll(async () => {
  process.env.GEMINI_API_KEY = '';
  ({ mongo, data } = await startTestDb());
  s1 = await signIn(app, 'student1@demo.local');
  s3 = await signIn(app, 'student3@demo.local');
  maths = await signIn(app, 'teacher.maths@demo.local');
  physics = await signIn(app, 'teacher.physics@demo.local');
});
afterAll(() => stopTestDb(mongo));
afterEach(() => {
  process.env.GEMINI_API_KEY = '';
  vi.restoreAllMocks();
});

describe('study plan templates', () => {
  it('every course topic has exactly 3 suggestions', () => {
    for (const s of SUBJECTS) {
      for (const topic of s.topics) {
        expect(STUDY_TEMPLATES[topic], `${s.name}: ${topic}`).toHaveLength(3);
      }
    }
  });
});

describe('GET /api/study-plan/me', () => {
  it('shows the weakest topics first, each with 3 suggestions (no AI key needed)', async () => {
    const res = await s3.agent.get('/api/study-plan/me');
    expect(res.status).toBe(200);
    expect(res.body.data.aiAvailable).toBe(false);
    const m = res.body.data.subjects.find((s) => s.subjectName === 'Mathematics');
    expect(m.topics).toHaveLength(2);
    expect(m.topics[0]).toMatchObject({ name: 'Derivatives', percentage: 35, band: 'remedial' }); // 7 of 20
    expect(m.topics[0].suggestions).toEqual(STUDY_TEMPLATES.Derivatives);
    expect(m.topics[0].percentage).toBeLessThanOrEqual(m.topics[1].percentage);
    expect(m.topics[0].focus).toMatch(/basics/);
  });

  it("only the student's own data", async () => {
    const res = await s1.agent.get('/api/study-plan/me');
    const m = res.body.data.subjects.find((s) => s.subjectName === 'Mathematics');
    expect(m.topics.every((t) => ['strong', 'satisfactory'].includes(t.band))).toBe(true); // Aarav is strong everywhere
  });

  it('teachers cannot open the student plan', async () => {
    expect((await maths.agent.get('/api/study-plan/me')).status).toBe(403);
  });
});

describe('POST /api/study-plan/me/personalise', () => {
  const post = (who) => who.agent.post('/api/study-plan/me/personalise').set('X-CSRF-Token', who.csrf).send({});

  it('demo mode (no key): politely refused, the template plan still works', async () => {
    const res = await post(s1);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/turned off/);
  });

  it('needs the CSRF header', async () => {
    const res = await s1.agent.post('/api/study-plan/me/personalise').send({});
    expect(res.status).toBe(403);
  });

  it('with a Gemini key: sends only subject + topic names (no marks, no name) through aiService', async () => {
  process.env.GEMINI_API_KEY = 'test-gemini-key-not-real';

  const calls = [];

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts) => {
    if (!String(url).includes('generativelanguage.googleapis.com')) {
      throw new Error('Unexpected external API request in test');
    }

    calls.push({
      body: JSON.parse(opts.body),
      headers: opts.headers,
    });

    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: 'Day 1: Derivatives practice.' }],
            },
          },
        ],
      }),
    };
  });

  const res = await post(s3);

  expect(res.status).toBe(200);
  expect(res.body.data).toEqual({
    answer: 'Day 1: Derivatives practice.',
    mode: 'gemini',
  });

  expect(calls).toHaveLength(1);
  expect(calls[0].headers['x-goog-api-key']).toBe('test-gemini-key-not-real');

  const prompt = calls[0].body.contents[0].parts[0].text;

  expect(prompt).toContain('Mathematics: Derivatives');
  expect(prompt).not.toMatch(/Kabir|%|\d+\.\d/);
});

describe('subject averages (chart data)', () => {
  it('a student gets every subject with their average, band and the class average', async () => {
    const res = await s1.agent.get('/api/analytics/me/subject-averages');
    expect(res.status).toBe(200);
    const bySubject = Object.fromEntries(res.body.data.subjects.map((s) => [s.subjectName, s]));
    expect(Object.keys(bySubject)).toEqual(['Mathematics', 'Physics']);
    expect(bySubject.Mathematics).toMatchObject({ band: 'strong', average: 87.5 }); // 70 of 80
    expect(bySubject.Mathematics.classAverage).toBeGreaterThan(50);
    expect(bySubject.Physics.average).toBe(85);
    expect(res.body.data.bands).toEqual({ strongMin: 80, satisfactoryMin: 60, remedialBelow: 40 });
  });

  it('a teacher viewing a student sees only the subject(s) they teach that student', async () => {
    const res = await physics.agent.get(`/api/analytics/students/${data.s1._id}/subject-averages`);
    expect(res.status).toBe(200);
    expect(res.body.data.subjects.map((s) => s.subjectName)).toEqual(['Physics']);
    expect(res.body.data.subjects[0].attendance).toBe(100);
  });

  it('a teacher cannot view a student outside their classes', async () => {
    expect((await physics.agent.get(`/api/analytics/students/${data.s4._id}/subject-averages`)).status).toBe(403);
    expect((await s1.agent.get(`/api/analytics/students/${data.s1._id}/subject-averages`)).status).toBe(403); // teacher route
  });
});})
