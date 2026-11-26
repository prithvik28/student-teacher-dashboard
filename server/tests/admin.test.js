import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User, ClassGroup, Enrollment, AuditLog } from '../src/models/index.js';
import { startTestDb, stopTestDb, signIn, DEMO_PASSWORD } from './helpers.js';

const app = createApp();
let mongo;
let admin;
let classA;

beforeAll(async () => {
  ({ mongo } = await startTestDb());
  admin = await signIn(app, 'admin@demo.local');
  classA = await ClassGroup.findOne().sort({ name: 1 });
});
afterAll(() => stopTestDb(mongo));

const post = (who, url, body) => who.agent.post(url).set('X-CSRF-Token', who.csrf).send(body);
const patch = (who, url, body) => who.agent.patch(url).set('X-CSRF-Token', who.csrf).send(body);

describe('admin permissions', () => {
  it('students and teachers cannot use admin routes', async () => {
    const student = await signIn(app, 'student1@demo.local');
    const teacher = await signIn(app, 'teacher.maths@demo.local');
    expect((await student.agent.get('/api/admin/students')).status).toBe(403);
    expect((await teacher.agent.get('/api/admin/students')).status).toBe(403);
    expect((await request(app).get('/api/admin/students')).status).toBe(401);
  });

  it('admin lists sections and students with filters', async () => {
    const classes = await admin.agent.get('/api/admin/classes');
    expect(classes.status).toBe(200);
    expect(classes.body.data.classes.length).toBeGreaterThan(0);

    const all = await admin.agent.get('/api/admin/students');
    expect(all.status).toBe(200);
    expect(all.body.data.students.every((s) => !('passwordHash' in s))).toBe(true);
    const disabled = await admin.agent.get('/api/admin/students?status=disabled');
    expect(disabled.body.data.students.map((s) => s.email)).toEqual(['disabled@demo.local']);
    const search = await admin.agent.get('/api/admin/students?q=student1');
    expect(search.body.data.students).toHaveLength(1);
    const inA = await admin.agent.get(`/api/admin/students?classId=${classA._id}`);
    expect(inA.body.data.students.every((s) => s.classId === String(classA._id))).toBe(true);
  });
});

describe('add student: server-generated login ID, random password, no forced change', () => {
  let temp;
  let email;
  it('creates a student with the next student ID, a school login ID and a random password', async () => {
    const res = await post(admin, '/api/admin/students', { name: 'New Student', rollNumber: 'a99', classId: String(classA._id) });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    temp = res.body.data.tempPassword;
    expect(temp).toHaveLength(14);
    expect(/[a-z]/.test(temp) && /[A-Z]/.test(temp) && /\d/.test(temp) && /[^A-Za-z0-9]/.test(temp)).toBe(true);
    email = res.body.data.student.email;
    expect(email).toMatch(/^newstudent\d{3,}@bmspc\.ac\.in$/);
    expect(res.body.data.student).toMatchObject({ rollNumber: 'A99', mustChangePassword: false, status: 'active' });
    expect(email).toBe(`newstudent${res.body.data.student.studentId}@bmspc.ac.in`);
    const user = await User.findOne({ email });
    expect(user.studentId).toBe(Number(res.body.data.student.studentId));
    expect(await Enrollment.exists({ student: user._id, class: classA._id })).toBeTruthy();
    const log = await AuditLog.findOne({ action: 'admin.student_create', entityId: user._id }).lean();
    expect(log).toBeTruthy();
    expect(JSON.stringify(log)).not.toContain(temp);
    const stored = await User.findById(user._id).select('+passwordHash').lean();
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/); // bcrypt hash, never the plain password
    expect(stored.passwordHash).not.toContain(temp);
  });

  it('rejects a duplicate roll number, an email field and bad input', async () => {
    const dupRoll = await post(admin, '/api/admin/students', { name: 'X Y', rollNumber: 'A01', classId: String(classA._id) });
    expect(dupRoll.status).toBe(409);
    expect(dupRoll.body.error.fields.rollNumber).toBeTruthy();
    const withEmail = await post(admin, '/api/admin/students', { name: 'X Y', email: 'xy@demo.local', rollNumber: 'Z01', classId: String(classA._id) });
    expect(withEmail.status).toBe(400); // the login ID is never chosen by the browser
    const bad = await post(admin, '/api/admin/students', { name: '', rollNumber: '', classId: 'x' });
    expect(bad.status).toBe(400);
    const noLetters = await post(admin, '/api/admin/students', { name: '12 34', rollNumber: 'Z02', classId: String(classA._id) });
    expect(noLetters.status).toBe(400);
  });

  it('two students with the same name get different IDs and login IDs; simultaneous adds never collide', async () => {
    const results = await Promise.all(['Z10', 'Z11', 'Z12', 'Z13', 'Z14'].map((roll) => post(admin, '/api/admin/students', { name: 'Same Name', rollNumber: roll, classId: String(classA._id) })));
    expect(results.every((r) => r.status === 201)).toBe(true);
    const ids = results.map((r) => r.body.data.student.studentId);
    const emails = results.map((r) => r.body.data.student.email);
    expect(new Set(ids).size).toBe(5);
    expect(new Set(emails).size).toBe(5);
    expect(new Set(results.map((r) => r.body.data.tempPassword)).size).toBe(5);
  });

  it('new student signs in and can use the app straight away (no forced change)', async () => {
    const s = await signIn(app, email, temp);
    expect(s.res.status).toBe(200);
    expect(s.res.body.data.user.mustChangePassword).toBe(false);
    expect((await s.agent.get('/api/me/classes')).status).toBe(200);
  });

  it('voluntary password change needs the right current password and a valid new one', async () => {
    const s = await signIn(app, email, temp);
    const weak = await post(s, '/api/auth/change-password', { currentPassword: temp, newPassword: 'short' });
    expect(weak.status).toBe(400);
    const same = await post(s, '/api/auth/change-password', { currentPassword: temp, newPassword: temp });
    expect(same.status).toBe(400);
    const wrong = await post(s, '/api/auth/change-password', { currentPassword: 'wrong-one-1', newPassword: 'MyNewPass123' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.fields.currentPassword).toBeTruthy();

    const ok = await post(s, '/api/auth/change-password', { currentPassword: temp, newPassword: 'MyNewPass123' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.mustChangePassword).toBe(false);
    expect((await s.agent.get('/api/me/classes')).status).toBe(200);

    expect((await signIn(app, email, temp)).res.status).toBe(401);
    expect((await signIn(app, email, 'MyNewPass123')).res.status).toBe(200);
  });
});

describe('disable / enable and reset password', () => {
  it('disabling blocks sign-in and kills the existing session; enabling restores it', async () => {
    const s = await signIn(app, 'student2@demo.local');
    const user = await User.findOne({ email: 'student2@demo.local' });
    const off = await patch(admin, `/api/admin/students/${user._id}/status`, { status: 'disabled' });
    expect(off.status).toBe(200);
    expect(off.body.data.student.status).toBe('disabled');
    expect((await s.agent.get('/api/auth/me')).status).toBe(401);
    expect((await signIn(app, 'student2@demo.local')).res.status).toBe(403);

    const on = await patch(admin, `/api/admin/students/${user._id}/status`, { status: 'active' });
    expect(on.body.data.student.status).toBe('active');
    expect((await signIn(app, 'student2@demo.local')).res.status).toBe(200);
  });

  it('admin cannot change a teacher through the student routes', async () => {
    const teacher = await User.findOne({ email: 'teacher.maths@demo.local' });
    expect((await patch(admin, `/api/admin/students/${teacher._id}/status`, { status: 'disabled' })).status).toBe(404);
    expect((await post(admin, `/api/admin/students/${teacher._id}/reset-password`)).status).toBe(404);
  });

  it('reset gives a new random password, signs old sessions out, and does not force a change', async () => {
    const s = await signIn(app, 'student3@demo.local');
    expect((await s.agent.get('/api/auth/me')).status).toBe(200);
    await new Promise((r) => setTimeout(r, 1100)); // sessions are compared to the second
    const user = await User.findOne({ email: 'student3@demo.local' });
    const res = await post(admin, `/api/admin/students/${user._id}/reset-password`);
    expect(res.status).toBe(200);
    const temp = res.body.data.tempPassword;
    expect(temp).toHaveLength(14);
    expect(res.body.data.student.mustChangePassword).toBe(false);

    expect((await s.agent.get('/api/auth/me')).status).toBe(401); // old session is gone
    expect((await signIn(app, 'student3@demo.local', DEMO_PASSWORD)).res.status).toBe(401); // old password is gone
    const fresh = await signIn(app, 'student3@demo.local', temp);
    expect(fresh.res.status).toBe(200);
    expect(fresh.res.body.data.user.mustChangePassword).toBe(false);
    expect((await fresh.agent.get('/api/me/classes')).status).toBe(200);
  });
});
