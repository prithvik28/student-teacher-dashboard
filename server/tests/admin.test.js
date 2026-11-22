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

describe('add student + forced password change on first login', () => {
  let temp;
  it('creates a student with a one-time password and enrolls them', async () => {
    const res = await post(admin, '/api/admin/students', { name: 'New Student', email: 'New.Student@demo.local', rollNumber: 'a99', classId: String(classA._id) });
    expect(res.status).toBe(201);
    temp = res.body.data.tempPassword;
    expect(temp).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/);
    expect(res.body.data.student).toMatchObject({ email: 'new.student@demo.local', rollNumber: 'A99', mustChangePassword: true, status: 'active' });
    const user = await User.findOne({ email: 'new.student@demo.local' });
    expect(await Enrollment.exists({ student: user._id, class: classA._id })).toBeTruthy();
    expect(await AuditLog.exists({ action: 'admin.student_create', entityId: user._id })).toBeTruthy();
    const log = await AuditLog.findOne({ action: 'admin.student_create', entityId: user._id }).lean();
    expect(JSON.stringify(log)).not.toContain(temp);
  });

  it('rejects duplicate email / roll number and bad input', async () => {
    const dupEmail = await post(admin, '/api/admin/students', { name: 'X Y', email: 'student1@demo.local', rollNumber: 'Z01', classId: String(classA._id) });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error.fields.email).toBeTruthy();
    const dupRoll = await post(admin, '/api/admin/students', { name: 'X Y', email: 'xy@demo.local', rollNumber: 'A01', classId: String(classA._id) });
    expect(dupRoll.status).toBe(409);
    expect(dupRoll.body.error.fields.rollNumber).toBeTruthy();
    const bad = await post(admin, '/api/admin/students', { name: '', email: 'nope', rollNumber: '', classId: 'x' });
    expect(bad.status).toBe(400);
  });

  it('new student can sign in but must change the password before anything else', async () => {
    const s = await signIn(app, 'new.student@demo.local', temp);
    expect(s.res.status).toBe(200);
    expect(s.res.body.data.user.mustChangePassword).toBe(true);
    const me = await s.agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    const blocked = await s.agent.get('/api/me/classes');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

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
    expect((await s.agent.get('/api/auth/me')).status).toBe(200);
    expect((await s.agent.get('/api/me/classes')).status).toBe(200);

    expect((await signIn(app, 'new.student@demo.local', temp)).res.status).toBe(401);
    expect((await signIn(app, 'new.student@demo.local', 'MyNewPass123')).res.status).toBe(200);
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

  it('reset gives a one-time password, signs old sessions out, and forces a change', async () => {
    const s = await signIn(app, 'student3@demo.local');
    expect((await s.agent.get('/api/auth/me')).status).toBe(200);
    await new Promise((r) => setTimeout(r, 1100)); // sessions are compared to the second
    const user = await User.findOne({ email: 'student3@demo.local' });
    const res = await post(admin, `/api/admin/students/${user._id}/reset-password`);
    expect(res.status).toBe(200);
    const temp = res.body.data.tempPassword;
    expect(res.body.data.student.mustChangePassword).toBe(true);

    expect((await s.agent.get('/api/auth/me')).status).toBe(401); // old session is gone
    expect((await signIn(app, 'student3@demo.local', DEMO_PASSWORD)).res.status).toBe(401); // old password is gone
    const fresh = await signIn(app, 'student3@demo.local', temp);
    expect(fresh.res.status).toBe(200);
    expect(fresh.res.body.data.user.mustChangePassword).toBe(true);
    expect((await fresh.agent.get('/api/me/classes')).status).toBe(403);
  });
});
