import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { User, ClassGroup, Enrollment, TeachingAssignment, Subject, Counter } from '../src/models/index.js';
import { nameParts, studentEmail, teacherEmailCandidate, allocateStudentId, formatStudentId } from '../src/services/accountIdentity.js';
import { generateInitialPassword } from '../src/services/passwordService.js';
import { buildPlan, readSnapshot, backup, apply, verify, encodePlan, decodePlan, sectionKey } from '../scripts/migration/accountMigration.js';

describe('login ID rules (pure)', () => {
  it('normalizes names safely', () => {
    expect(nameParts('Rahul Sharma')).toEqual({ first: 'rahul', last: 'sharma' });
    expect(nameParts("  Ánanya   D'Souza (demo) ")).toEqual({ first: 'ananya', last: 'dsouza' });
    expect(nameParts('Priya K. Reddy')).toEqual({ first: 'priya', last: 'reddy' });
    expect(nameParts('Madonna')).toEqual({ first: 'madonna', last: '' });
    expect(nameParts('123 !!')).toBeNull();
  });
  it('builds student and teacher login IDs', () => {
    expect(studentEmail('Rahul Sharma', 1)).toBe('rahulsharma001@bmspc.ac.in');
    expect(studentEmail('Priya Reddy', 42)).toBe('priyareddy042@bmspc.ac.in');
    expect(studentEmail('Arjun Kumar', 1234)).toBe('arjunkumar1234@bmspc.ac.in');
    expect(formatStudentId(7)).toBe('007');
    expect(teacherEmailCandidate('Anitha Sharma')).toBe('anithasharma@bmspc.ac.in');
    expect(teacherEmailCandidate('Anitha Sharma', 2)).toBe('anithasharma2@bmspc.ac.in');
    expect(() => studentEmail('Rahul Sharma', 0)).toThrow();
  });
  it('reads section letters', () => {
    expect(sectionKey('2nd Year – Section C')).toBe('C');
    expect(sectionKey('Batch Blue')).toBeNull();
  });
  it('generates strong, different random passwords', () => {
    const list = Array.from({ length: 300 }, () => generateInitialPassword());
    expect(new Set(list).size).toBe(300);
    for (const p of list) {
      expect(p).toHaveLength(14);
      expect(/[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[#$%@!*?+=]/.test(p)).toBe(true);
    }
  });
});

describe('account migration (backup, apply, verify, re-run)', () => {
  let rs;
  const app = createApp();
  const OLD = 'old-shared-password-1';
  const plain = new Map();
  let plan;
  let adminBefore;

  beforeAll(async () => {
    rs = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDB(rs.getUri());
    await Promise.all([User, ClassGroup, Enrollment, TeachingAssignment, Subject, Counter].map((M) => M.syncIndexes()));
    const hash = await bcrypt.hash(OLD, 4);
    // Six sections created in a scrambled order, so the plan must sort them by letter.
    const letters = ['C', 'A', 'F', 'B', 'E', 'D'];
    const classes = await ClassGroup.insertMany(letters.map((l) => ({ name: `2nd Year – Section ${l}`, academicYear: '2026-27' })));
    const subject = await Subject.create({ code: 'MAT201', name: 'Maths' });
    await User.create({ name: 'Admin (demo)', email: 'admin@demo.local', role: 'admin', passwordHash: hash });
    const t1 = await User.create({ name: 'Anitha Sharma', email: 'anitha.sharma@demo.local', role: 'teacher', passwordHash: hash });
    await User.create({ name: 'Anitha Sharma', email: 'anitha.sharma2@demo.local', role: 'teacher', passwordHash: hash });
    await User.create({ name: 'Rajesh Kumar', email: 'rajesh.kumar@demo.local', role: 'teacher', passwordHash: hash, status: 'disabled' });
    await TeachingAssignment.create({ teacher: t1._id, class: classes[0]._id, subject: subject._id });
    for (const [i, cls] of classes.entries()) {
      const l = letters[i];
      // roll 10 before roll 2 in insert order: numeric roll order must win
      for (const roll of [`${l}10`, `${l}02`]) {
        const s = await User.create({ name: roll.endsWith('02') ? 'Same Name' : `Student ${l}`, email: `stu.${roll.toLowerCase()}@demo.local`, role: 'student', rollNumber: roll, passwordHash: hash });
        await Enrollment.create({ student: s._id, class: cls._id });
      }
    }
    adminBefore = await User.findOne({ role: 'admin' }).select('+passwordHash').lean();
  }, 120000);
  afterAll(async () => { await disconnectDB(); await rs?.stop(); });

  it('plans IDs in section order A-F, then roll order, globally', async () => {
    const p = buildPlan(await readSnapshot(mongoose.connection.db));
    expect(p.issues).toEqual([]);
    expect(p.sections.map((s) => s.key)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    const students = p.rows.filter((r) => r.role === 'student');
    expect(students.map((r) => r.rollNumber)).toEqual(['A02', 'A10', 'B02', 'B10', 'C02', 'C10', 'D02', 'D10', 'E02', 'E10', 'F02', 'F10']);
    expect(students.map((r) => r.studentId)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(students[0].newEmail).toBe('samename001@bmspc.ac.in');
    expect(students[2].newEmail).toBe('samename003@bmspc.ac.in'); // same name, different ID
    const teachers = p.rows.filter((r) => r.role === 'teacher').map((r) => r.newEmail);
    expect(teachers).toEqual(['anithasharma@bmspc.ac.in', 'anithasharma2@bmspc.ac.in', 'rajeshkumar@bmspc.ac.in']);
    expect(p.rows.some((r) => r.oldEmail === 'admin@demo.local')).toBe(false);
    // Same snapshot -> same plan (repeatable).
    expect(buildPlan(await readSnapshot(mongoose.connection.db)).rows).toEqual(p.rows);

    for (const r of p.rows) {
      const pw = generateInitialPassword();
      plain.set(r.id, pw);
      r.passwordHash = await bcrypt.hash(pw, 4);
    }
    const enc = encodePlan(p);
    plan = decodePlan(enc.b64, enc.sha256);
    expect(() => decodePlan(enc.b64, 'wrong')).toThrow();
  });

  it('refuses to migrate without a verified backup', async () => {
    await expect(apply(mongoose.connection.db, mongoose.connection.getClient(), plan, { tag: 'nobackup1' })).rejects.toThrow(/backup/);
  });

  it('backs up, migrates, verifies, and a second run changes nothing', async () => {
    const db = mongoose.connection.db;
    const client = mongoose.connection.getClient();
    const m = await backup(db, 'test1');
    expect(m.verified).toBe(true);
    expect((await backup(db, 'test1')).createdAt).toEqual(m.createdAt); // kept, not overwritten
    expect((await apply(db, client, plan, { tag: 'test1' })).changed).toBe(15);
    const v = await verify(db, plan, { tag: 'test1' });
    expect(v.failures).toEqual([]);
    expect(v.report.adminsIdentical).toBe(1);
    expect(v.report.uniquePasswordHashes).toBe(15);
    expect(v.report.studentIdCounter).toBe(12);
    expect((await apply(db, client, plan, { tag: 'test1' })).changed).toBe(0);
    expect((await verify(db, plan, { tag: 'test1' })).ok).toBe(true);
    const admin = await User.findOne({ role: 'admin' }).select('+passwordHash').lean();
    expect(admin).toEqual(adminBefore);
  });

  it('new passwords work, the old shared one does not, no forced change, admin unchanged', async () => {
    const row = plan.rows.find((r) => r.role === 'student');
    const ok = await request(app).post('/api/auth/login').send({ email: row.newEmail, password: plain.get(row.id) });
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.mustChangePassword).toBe(false);
    expect((await request(app).post('/api/auth/login').send({ email: row.newEmail, password: OLD })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: row.oldEmail, password: OLD })).status).toBe(401);
    const t = plan.rows.find((r) => r.newEmail === 'anithasharma@bmspc.ac.in');
    expect((await request(app).post('/api/auth/login').send({ email: t.newEmail, password: plain.get(t.id) })).status).toBe(200);
    const disabled = plan.rows.find((r) => r.newEmail === 'rajeshkumar@bmspc.ac.in');
    expect((await request(app).post('/api/auth/login').send({ email: disabled.newEmail, password: plain.get(disabled.id) })).status).toBe(403);
    expect((await request(app).post('/api/auth/login').send({ email: 'admin@demo.local', password: OLD })).status).toBe(200);
  });

  it('IDs are permanent: moving section keeps them; new students continue the sequence', async () => {
    const s = await User.findOne({ studentId: 1 });
    const classes = await ClassGroup.find().sort({ name: 1 });
    await Enrollment.updateOne({ student: s._id }, { $set: { class: classes[5]._id } });
    const again = buildPlan(await readSnapshot(mongoose.connection.db));
    expect(again.rows.find((r) => r.id === String(s._id))).toMatchObject({ studentId: 1, newEmail: s.email });
    const ids = await Promise.all([1, 2, 3, 4].map(() => allocateStudentId()));
    expect(new Set(ids).size).toBe(4);
    expect(Math.min(...ids)).toBe(13);
  });

  it('refuses a plan that no longer matches the accounts', async () => {
    const extra = await User.create({ name: 'Late Joiner', email: 'late@demo.local', role: 'student', rollNumber: 'Z1', passwordHash: 'x' });
    await expect(apply(mongoose.connection.db, mongoose.connection.getClient(), plan, { tag: 'test1' })).rejects.toThrow(/Nothing was changed/);
    await User.deleteOne({ _id: extra._id });
  });
});
