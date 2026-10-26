import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let student1;
let mathsTeacher;
let physicsTeacher;

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
  student1 = (await signIn(app, 'student1@demo.local')).agent; // Class A
  mathsTeacher = (await signIn(app, 'teacher.maths@demo.local')).agent; // Classes A + B
  physicsTeacher = (await signIn(app, 'teacher.physics@demo.local')).agent; // Class A only
});
afterAll(() => stopTestDb(mongo));

describe('unauthenticated access', () => {
  it.each(['/api/me/classes', '/api/students/000000000000000000000000', '/api/classes/000000000000000000000000/students'])(
    'GET %s returns 401',
    async (path) => {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
    },
  );
});

describe('student data isolation', () => {
  it('a student can view their own profile', async () => {
    const res = await student1.get(`/api/students/${data.s1._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.student.name).toBe('Aarav Demo');
  });

  it("a student CANNOT view a classmate's profile by changing the id", async () => {
    const res = await student1.get(`/api/students/${data.s2._id}`);
    expect(res.status).toBe(403);
  });

  it('a student cannot view a student in another class', async () => {
    const res = await student1.get(`/api/students/${data.s4._id}`);
    expect(res.status).toBe(403);
  });

  it('a student cannot use teacher-only endpoints', async () => {
    const res = await student1.get(`/api/classes/${data.classA._id}/students`);
    expect(res.status).toBe(403);
  });

  it('a student only sees their own classes', async () => {
    const res = await student1.get('/api/me/classes');
    expect(res.status).toBe(200);
    expect(res.body.data.classes.map((c) => c.name)).toEqual(['Demo BSc CS – Sem 3 A']);
  });

  it('a malformed id is rejected with 400, not a crash', async () => {
    const res = await student1.get('/api/students/not-an-id');
    expect(res.status).toBe(400);
  });
});

describe('teacher scope', () => {
  it('a teacher sees only the classes and subjects assigned to them', async () => {
    const res = await physicsTeacher.get('/api/me/classes');
    expect(res.status).toBe(200);
    expect(res.body.data.teaching).toHaveLength(1);
    expect(res.body.data.teaching[0]).toMatchObject({ className: 'Demo BSc CS – Sem 3 A', subjectCode: 'PHY201', studentCount: 3 });
  });

  it('a teacher can list students in a class they teach', async () => {
    const res = await physicsTeacher.get(`/api/classes/${data.classA._id}/students`);
    expect(res.status).toBe(200);
    expect(res.body.data.students.map((s) => s.rollNumber)).toEqual(['A01', 'A02', 'A03']);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  it('a teacher CANNOT list students in a class they do not teach', async () => {
    const res = await physicsTeacher.get(`/api/classes/${data.classB._id}/students`);
    expect(res.status).toBe(403);
  });

  it("a teacher can view a student in their class but not one outside it", async () => {
    expect((await physicsTeacher.get(`/api/students/${data.s1._id}`)).status).toBe(200);
    expect((await physicsTeacher.get(`/api/students/${data.s4._id}`)).status).toBe(403);
    expect((await mathsTeacher.get(`/api/students/${data.s4._id}`)).status).toBe(200);
  });

  it('pagination limits are enforced', async () => {
    const ok = await mathsTeacher.get(`/api/classes/${data.classB._id}/students?limit=2&page=1`);
    expect(ok.status).toBe(200);
    expect(ok.body.data.students).toHaveLength(2);
    expect(ok.body.data.total).toBe(4);
    const tooBig = await mathsTeacher.get(`/api/classes/${data.classB._id}/students?limit=5000`);
    expect(tooBig.status).toBe(400);
  });
});

describe('account status', () => {
  it('disabling an account cuts off an existing session immediately', async () => {
    const { agent } = await signIn(app, 'student5@demo.local');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    data.s5.status = 'disabled';
    await data.s5.save();
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
