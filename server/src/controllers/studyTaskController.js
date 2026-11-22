import mongoose from 'mongoose';
import { StudyTask } from '../models/index.js';
import { studentSubjects, buildStudyPlan } from '../services/studentPerformanceService.js';
import { todayString } from '../services/attendanceService.js';
import { httpError } from '../utils/httpError.js';

const shape = (t) => ({ id: t._id, title: t.title, subjectName: t.subjectName, day: t.day, minutes: t.minutes, kind: t.kind, done: t.done, doneAt: t.doneAt });

// Adds n days to a YYYY-MM-DD string.
export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Monday of the week that contains `day`.
export function weekStart(day) {
  const d = new Date(`${day}T00:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7; // Monday = 0
  return addDays(day, -offset);
}

// Consecutive days (ending today, or yesterday if nothing is done yet today) with at least one finished task.
export function streak(doneDays, today) {
  const set = new Set(doneDays);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) { n += 1; day = addDays(day, -1); }
  return n;
}

// GET /api/study-tasks?from&to: MY tasks (default: this week) + progress numbers.
export async function list(req, res) {
  const today = todayString();
  const from = req.valid.query.from || weekStart(today);
  const to = req.valid.query.to || addDays(from, 6);
  if (to < from) throw httpError(400, 'The end date must be after the start date.');
  const [tasks, doneRecent] = await Promise.all([
    StudyTask.find({ student: req.user.id, day: mongoose.trusted({ $gte: from, $lte: to }) }).sort({ day: 1, createdAt: 1 }).lean(),
    StudyTask.find({ student: req.user.id, done: true, day: mongoose.trusted({ $gte: addDays(today, -60), $lte: today }) }).select('day').lean(),
  ]);
  const done = tasks.filter((t) => t.done);
  const todays = tasks.filter((t) => t.day === today);
  res.json({
    success: true,
    data: {
      today, from, to,
      tasks: tasks.map(shape),
      progress: {
        weekTotal: tasks.length,
        weekDone: done.length,
        weekPercent: tasks.length ? Math.round((done.length / tasks.length) * 100) : 0,
        minutesDone: done.reduce((s, t) => s + t.minutes, 0),
        todayTotal: todays.length,
        todayDone: todays.filter((t) => t.done).length,
        dailyGoalMinutes: req.user.doc.preferences?.dailyStudyMinutes ?? 60,
        todayMinutesDone: todays.filter((t) => t.done).reduce((s, t) => s + t.minutes, 0),
        streakDays: streak([...new Set(doneRecent.map((t) => t.day))], today),
      },
    },
  });
}

// POST /api/study-tasks
export async function create(req, res) {
  const count = await StudyTask.countDocuments({ student: req.user.id, day: req.valid.body.day });
  if (count >= 20) throw httpError(409, 'That day already has 20 tasks. Finish or remove some first.');
  const t = await StudyTask.create({ ...req.valid.body, student: req.user.id });
  res.status(201).json({ success: true, data: { task: shape(t) } });
}

// PATCH /api/study-tasks/:id (only MY tasks)
export async function update(req, res) {
  const t = await StudyTask.findOne({ _id: req.valid.params.id, student: req.user.id });
  if (!t) throw httpError(404, 'Task not found.');
  const { done, ...rest } = req.valid.body;
  Object.assign(t, rest);
  if (done !== undefined) { t.done = done; t.doneAt = done ? new Date() : null; }
  await t.save();
  res.json({ success: true, data: { task: shape(t) } });
}

// DELETE /api/study-tasks/:id
export async function remove(req, res) {
  const r = await StudyTask.deleteOne({ _id: req.valid.params.id, student: req.user.id });
  if (!r.deletedCount) throw httpError(404, 'Task not found.');
  res.json({ success: true, data: {} });
}

// POST /api/study-tasks/generate: fill the next 7 days from the weak-topic plan (weakest first, revision for strong topics).
// Skips days that already have tasks, so pressing it twice does not create duplicates.
export async function generate(req, res) {
  const today = todayString();
  const plan = buildStudyPlan(await studentSubjects(req.user.id));
  const topics = plan.flatMap((s) => s.topics.map((t) => ({ ...t, subjectName: s.subjectName }))).sort((a, b) => a.percentage - b.percentage);
  if (!topics.length) throw httpError(409, 'There are no marks yet, so there is nothing to plan from.');

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const busy = new Set(await StudyTask.distinct('day', { student: req.user.id, day: mongoose.trusted({ $in: days }) }));
  const docs = [];
  let i = 0;
  for (const day of days) {
    if (busy.has(day)) continue;
    for (let k = 0; k < 2; k += 1) {
      const t = topics[i % topics.length];
      i += 1;
      const weak = t.band === 'remedial' || t.band === 'needs_improvement';
      docs.push({
        student: req.user.id, day, subjectName: t.subjectName,
        title: `${weak ? 'Practise' : 'Revise'} ${t.name}: ${t.suggestions[(i - 1) % t.suggestions.length]}`.slice(0, 140),
        minutes: weak ? 30 : 20, kind: weak ? 'practice' : 'revision',
      });
    }
  }
  const created = docs.length ? await StudyTask.insertMany(docs) : [];
  res.status(201).json({ success: true, data: { created: created.length, skippedDays: busy.size } });
}
