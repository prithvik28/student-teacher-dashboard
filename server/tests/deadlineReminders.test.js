import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { Notification, Assignment, Submission } from '../src/models/index.js';
import { sweepDeadlineReminders, ensureDeadlineReminders } from '../src/services/notificationService.js';
import { startDeadlineReminderJob } from '../src/jobs/deadlineReminders.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let maths;
let s1;
const inHours = (h) => new Date(Date.now() + h * 3600 * 1000);
const send = (who, method, url, body) => who.agent[method](url).set('X-CSRF-Token', who.csrf).send(body);
const reminders = (assignmentId) => Notification.find({ key: `deadline:${assignmentId}` }).lean();

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
  maths = await signIn(app, 'teacher.maths@demo.local');
  s1 = await signIn(app, 'student1@demo.local');
});
afterAll(() => stopTestDb(mongo));

describe('deadline reminders (no page visit needed)', () => {
  it('publishing work due within 48 h reminds every student in the class straight away, once each', async () => {
    const res = await send(maths, 'post', '/api/assignments', {
      classId: String(data.classA._id), subjectId: String(data.maths._id), title: 'Due tomorrow', instructions: 'Quick practice.', dueAt: inHours(24).toISOString(), publish: true,
    });
    expect(res.status).toBe(201);
    const id = res.body.data.assignment._id;
    const first = await reminders(id);
    expect(first.map((n) => String(n.user)).sort()).toEqual([data.s1, data.s2, data.s3].map((s) => String(s._id)).sort());
    expect(first.every((n) => n.type === 'deadline')).toBe(true);

    // The sweep and a page load running again create no duplicates.
    await sweepDeadlineReminders();
    await ensureDeadlineReminders(data.s1._id);
    await Promise.all([sweepDeadlineReminders(), sweepDeadlineReminders()]);
    expect((await reminders(id)).length).toBe(3);
  });

  it('the background sweep reminds only students who have not submitted, and skips work due later', async () => {
    const base = { class: data.classA._id, subject: data.maths._id, createdBy: data.mathsTeacher._id, instructions: 'x', status: 'published', publishedAt: new Date() };
    const [soon, later] = await Assignment.create([{ ...base, title: 'Sweep soon', dueAt: inHours(30) }, { ...base, title: 'Sweep later', dueAt: inHours(24 * 6) }]);
    await Submission.create({ assignment: soon._id, student: data.s1._id, note: 'done', submittedAt: new Date() });
    expect(await sweepDeadlineReminders()).toBe(2);
    expect((await reminders(soon._id)).map((n) => String(n.user)).sort()).toEqual([data.s2, data.s3].map((s) => String(s._id)).sort());
    expect((await reminders(later._id)).length).toBe(0);
  });

  it('moving a deadline into the 48-hour window creates the reminder', async () => {
    const later = await Assignment.findOne({ title: 'Sweep later' });
    const res = await send(maths, 'patch', `/api/assignments/${later._id}`, { dueAt: inHours(10).toISOString() });
    expect(res.status).toBe(200);
    expect((await reminders(later._id)).length).toBe(3);
  });

  it('respects the deadline notification switch', async () => {
    await send(s1, 'patch', '/api/me/profile', { preferences: { notifyDeadlines: false } });
    const base = { class: data.classA._id, subject: data.maths._id, createdBy: data.mathsTeacher._id, instructions: 'x', status: 'published', publishedAt: new Date() };
    const a = await Assignment.create({ ...base, title: 'Opted out', dueAt: inHours(20) });
    await sweepDeadlineReminders();
    expect((await reminders(a._id)).map((n) => String(n.user))).not.toContain(String(data.s1._id));
    await send(s1, 'patch', '/api/me/profile', { preferences: { notifyDeadlines: true } });
  });

  it('the unread count includes the reminders and drops when they are read', async () => {
    const before = (await s1.agent.get('/api/notifications?limit=1')).body.data.unreadCount;
    const mine = await Notification.find({ user: data.s1._id, type: 'deadline', readAt: null }).lean();
    expect(before).toBeGreaterThanOrEqual(mine.length);
    await send(s1, 'post', `/api/notifications/${mine[0]._id}/read`);
    expect((await s1.agent.get('/api/notifications?limit=1')).body.data.unreadCount).toBe(before - 1);
  });

  it('the timer job runs a sweep and can be switched off', async () => {
    expect(startDeadlineReminderJob({ minutes: 0 })).toBeNull();
    const job = startDeadlineReminderJob({ minutes: 60, log: { log() {}, error() {} } });
    await job.run();
    job.stop();
  });
});
