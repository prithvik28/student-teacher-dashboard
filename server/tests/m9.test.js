import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { Notification, Assignment } from '../src/models/index.js';
import { streak, weekStart, addDays } from '../src/controllers/studyTaskController.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;
let s1;
let s3;
let maths;
let physics;
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();
const send = (who, method, url, body) => who.agent[method](url).set('X-CSRF-Token', who.csrf).send(body);

beforeAll(async () => {
  delete process.env.OPENAI_API_KEY;
  ({ mongo, data } = await startTestDb());
  s1 = await signIn(app, 'student1@demo.local');
  s3 = await signIn(app, 'student3@demo.local');
  maths = await signIn(app, 'teacher.maths@demo.local');
  physics = await signIn(app, 'teacher.physics@demo.local');
});
afterAll(() => stopTestDb(mongo));

describe('remedial learning', () => {
  const q = () => `classId=${data.classA._id}&subjectId=${data.maths._id}`;

  it('groups students below 40% by topic, with a suggested assignment (teacher only)', async () => {
    const res = await maths.agent.get(`/api/remedial/overview?${q()}`);
    expect(res.status).toBe(200);
    const deriv = res.body.data.groups.find((g) => g.topicName === 'Derivatives');
    expect(deriv.students.map((s) => s.name)).toEqual(['Kabir Demo']);
    expect(deriv.students[0].percentage).toBe(35);
    expect(deriv.recommendation.title).toMatch(/Derivatives/);
    expect((await physics.agent.get(`/api/remedial/overview?${q()}`)).status).toBe(403);
    expect((await s3.agent.get(`/api/remedial/overview?${q()}`)).status).toBe(403);
  });

  it('assigns remedial work only to chosen students, notifies them and blocks duplicates', async () => {
    const topicId = String(data.maths.topics.find((t) => t.name === 'Derivatives')._id);
    const body = { classId: String(data.classA._id), subjectId: String(data.maths._id), topicId, studentIds: [String(data.s3._id)], title: 'Remedial practice: Derivatives', instructions: 'Do 10 questions.', dueAt: inDays(5) };
    const res = await send(maths, 'post', '/api/remedial/assign', body);
    expect(res.status).toBe(201);
    expect(res.body.data.assigned).toBe(1);
    const a = await Assignment.findById(res.body.data.assignment.id);
    expect(a.kind).toBe('remedial');
    expect(a.baseline[0].percentage).toBe(35);

    // Kabir sees it and got a notification; Aarav (same class) does not see it at all.
    expect((await s3.agent.get('/api/assignments/mine')).body.data.assignments.some((x) => x.kind === 'remedial')).toBe(true);
    expect((await s1.agent.get('/api/assignments/mine')).body.data.assignments.some((x) => x.kind === 'remedial')).toBe(false);
    expect((await s1.agent.get(`/api/assignments/mine/${a._id}`)).status).toBe(404);
    expect(await Notification.countDocuments({ user: data.s3._id, type: 'remedial' })).toBe(1);
    expect(await Notification.countDocuments({ user: data.s1._id, type: 'remedial' })).toBe(0);

    // Same topic again for the same student: refused (no duplicate work).
    expect((await send(maths, 'post', '/api/remedial/assign', body)).status).toBe(409);

    // Progress shows before vs now and completion.
    const p = await maths.agent.get(`/api/remedial/progress?${q()}`);
    expect(p.body.data.items[0]).toMatchObject({ assigned: 1, completed: 0, topicName: 'Derivatives' });
    expect(p.body.data.items[0].students[0]).toMatchObject({ before: 35, now: 35, change: 0 });
  });

  it('a student sees only their own weak topics and remedial work', async () => {
    const res = await s3.agent.get('/api/remedial/me');
    expect(res.status).toBe(200);
    expect(res.body.data.weakTopics.map((t) => t.name)).toContain('Derivatives');
    expect(res.body.data.assignments).toHaveLength(1);
    const strong = await s1.agent.get('/api/remedial/me');
    expect(strong.body.data.weakTopics).toEqual([]);
    expect(JSON.stringify(strong.body)).not.toMatch(/Kabir/);
  });
});

describe('notifications', () => {
  it('lists only my notifications, counts unread, and marks them read', async () => {
    const list = await s3.agent.get('/api/notifications');
    expect(list.status).toBe(200);
    expect(list.body.data.unreadCount).toBeGreaterThan(0);
    const first = list.body.data.items[0];
    expect((await send(s1, 'post', `/api/notifications/${first.id}/read`)).status).toBe(404); // not Aarav's
    expect((await send(s3, 'post', `/api/notifications/${first.id}/read`)).body.data.notification.read).toBe(true);
    await send(s3, 'post', '/api/notifications/read-all');
    expect((await s3.agent.get('/api/notifications')).body.data.unreadCount).toBe(0);
  });

  it('teacher announcements notify the class; other teachers cannot post to it', async () => {
    const body = { classId: String(data.classA._id), subjectId: String(data.maths._id), title: 'Test on Monday', body: 'Revise chapter 3.' };
    expect((await send(maths, 'post', '/api/announcements', body)).status).toBe(201);
    expect((await send(physics, 'post', '/api/announcements', body)).status).toBe(403);
    const seen = await s1.agent.get('/api/announcements');
    expect(seen.body.data.items[0]).toMatchObject({ title: 'Test on Monday', subjectName: 'Mathematics' });
    expect(await Notification.countDocuments({ user: data.s1._id, type: 'announcement' })).toBe(1);
  });

  it('respects a student turning announcement notifications off', async () => {
    await send(s1, 'patch', '/api/me/profile', { preferences: { notifyAnnouncements: false } });
    const body = { classId: String(data.classA._id), subjectId: String(data.maths._id), title: 'Second notice', body: '' };
    await send(maths, 'post', '/api/announcements', body);
    expect(await Notification.countDocuments({ user: data.s1._id, type: 'announcement' })).toBe(1);
    await send(s1, 'patch', '/api/me/profile', { preferences: { notifyAnnouncements: true } });
  });
});

describe('assignment feedback', () => {
  it('teacher evaluates a submission; the student sees marks and feedback', async () => {
    const created = await send(maths, 'post', '/api/assignments', { classId: String(data.classA._id), subjectId: String(data.maths._id), title: 'Worksheet 9', instructions: '', dueAt: inDays(3), publish: true, maxMarks: 10 });
    expect(created.status).toBe(201);
    const id = created.body.data.assignment._id;
    expect(await Notification.countDocuments({ user: data.s1._id, type: 'assignment', title: 'New assignment: Worksheet 9' })).toBe(1);
    await send(s1, 'put', `/api/assignments/mine/${id}/submission`, { note: 'Done', link: '' });
    expect(await Notification.countDocuments({ user: data.mathsTeacher._id, title: 'New submission: Worksheet 9' })).toBe(1);
    expect(await Notification.countDocuments({ user: data.physicsTeacher._id, title: 'New submission: Worksheet 9' })).toBe(0);
    expect((await send(maths, 'put', `/api/assignments/${id}/submissions/${data.s1._id}/evaluate`, { marks: 11, feedback: 'x' })).status).toBe(400);
    const ev = await send(maths, 'put', `/api/assignments/${id}/submissions/${data.s1._id}/evaluate`, { marks: 9, feedback: 'Neat work.' });
    expect(ev.status).toBe(200);
    expect((await send(physics, 'put', `/api/assignments/${id}/submissions/${data.s1._id}/evaluate`, { marks: 1, feedback: '' })).status).toBe(403);
    const mine = await s1.agent.get(`/api/assignments/mine/${id}`);
    expect(mine.body.data.submission).toMatchObject({ marks: 9, feedback: 'Neat work.' });
    expect(await Notification.countDocuments({ user: data.s1._id, type: 'feedback' })).toBe(1);
  });
});

describe('study planner', () => {
  it('date helpers', () => {
    expect(addDays('2026-11-30', 2)).toBe('2026-12-02');
    expect(weekStart('2026-11-22')).toBe('2026-11-16'); // a Sunday → that week's Monday
    expect(streak(['2026-11-22', '2026-11-21', '2026-11-19'], '2026-11-22')).toBe(2);
    expect(streak(['2026-11-21'], '2026-11-22')).toBe(1);
  });

  it('a student adds, completes and deletes their own tasks; others cannot touch them', async () => {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const created = await send(s1, 'post', '/api/study-tasks', { title: 'Revise limits', day, minutes: 25 });
    expect(created.status).toBe(201);
    const id = created.body.data.task.id;
    expect((await send(s3, 'patch', `/api/study-tasks/${id}`, { done: true })).status).toBe(404);
    expect((await send(s1, 'patch', `/api/study-tasks/${id}`, { done: true })).body.data.task.done).toBe(true);
    const list = await s1.agent.get('/api/study-tasks');
    expect(list.body.data.progress).toMatchObject({ todayDone: 1, todayMinutesDone: 25, streakDays: 1 });
    expect((await send(s1, 'delete', `/api/study-tasks/${id}`)).status).toBe(200);
    expect((await send(maths, 'post', '/api/study-tasks', { title: 'x y', day })).status).toBe(403);
  });

  it('generates a week of tasks from weak topics without duplicating days', async () => {
    const first = await send(s3, 'post', '/api/study-tasks/generate');
    expect(first.status).toBe(201);
    expect(first.body.data.created).toBe(14);
    const again = await send(s3, 'post', '/api/study-tasks/generate');
    expect(again.body.data.created).toBe(0);
  });
});

describe('profile and AI tutor', () => {
  it('reads and updates my profile; cannot change name or role', async () => {
    const res = await send(s1, 'patch', '/api/me/profile', { phone: '+91 98765 43210', bio: 'Likes maths', preferences: { dailyStudyMinutes: 90 } });
    expect(res.status).toBe(200);
    expect(res.body.data.profile).toMatchObject({ phone: '+91 98765 43210', bio: 'Likes maths', preferences: { dailyStudyMinutes: 90 } });
    expect((await send(s1, 'patch', '/api/me/profile', { role: 'teacher' })).status).toBe(400);
  });

  it('personalised tutor mode is clearly labelled demo without a key', async () => {
    const res = await send(s3, 'post', '/api/assistant/ask', { question: 'What should I study next?', tutorMode: 'personal' });
    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('demo');
    expect(res.body.data.answer).toMatch(/DEMO MODE/);
    expect(res.body.data.answer).toMatch(/Derivatives/);
    expect(res.body.data.answer).not.toMatch(/Kabir/);
  });
});
