import mongoose from 'mongoose';
import { AiQuestion, Enrollment, TeachingAssignment, Subject } from '../models/index.js';
import { askAi, getAiConfig, redactPersonalInfo, AiUnavailableError } from '../services/aiService.js';
import { httpError } from '../utils/httpError.js';
import { studentSubjects as performance } from '../services/studentPerformanceService.js';
import { LEVEL_LABELS } from '../config/analytics.js';

// A short, name-free summary of the student's own topic levels for the personalised tutor.
async function personalContext(studentId) {
  const subjects = await performance(studentId);
  const lines = subjects.filter((s) => s.average !== null).map((s) => {
    const topics = [...s.topics].sort((a, b) => a.percentage - b.percentage)
      .map((t) => `${t.name} ${t.percentage}% (${LEVEL_LABELS[t.band] || 'no level'})`).join('; ');
    return `${s.subjectName}: average ${s.average}%. Topics: ${topics}`;
  });
  return lines.length ? lines.join('\n') : 'No marks recorded yet.';
}

// Subjects taught in the student's classes (for the "Subject" dropdown).
async function studentSubjects(studentId) {
  const classIds = (await Enrollment.find({ student: studentId })).map((e) => e.class);
  if (!classIds.length) return [];
  const subjectIds = await TeachingAssignment.distinct('subject', { class: mongoose.trusted({ $in: classIds }) });
  return Subject.find({ _id: mongoose.trusted({ $in: subjectIds }) }).sort({ name: 1 }).select('name code');
}

// GET /api/assistant/options
export async function options(req, res) {
  const subjects = await studentSubjects(req.user.id);
  res.json({
    success: true,
    data: { mode: getAiConfig().mode, subjects: subjects.map((s) => ({ id: s._id, name: s.name, code: s.code })) },
  });
}

// POST /api/assistant/ask  { question, subjectId? }
export async function ask(req, res) {
  const { question, subjectId, tutorMode } = req.valid.body;
  let subjectName;
  if (subjectId) {
    const allowed = (await studentSubjects(req.user.id)).find((s) => String(s._id) === subjectId);
    if (!allowed) throw httpError(403, 'You are not studying this subject.');
    subjectName = allowed.name;
  }

  // Personal details are removed before the question goes to OpenAI or the database.
  const clean = redactPersonalInfo(question);
  let result;
  try {
    const rawContext = tutorMode === 'personal'
      ? await personalContext(req.user.id)
      : undefined;

    const context = rawContext
      ? redactPersonalInfo(rawContext)
      : undefined;

    result = await askAi({ question: clean, subjectName, context });
  } catch (err) {
    if (err instanceof AiUnavailableError) throw Object.assign(httpError(503, err.message), { expose: true });
    throw err;
  }

  const saved = await AiQuestion.create({ student: req.user.id, subject: subjectId || undefined, question: clean, answer: result.answer, mode: result.mode });
  res.json({
    success: true,
    data: { id: saved._id, question: clean, answer: result.answer, mode: result.mode, tutorMode, redacted: clean !== question, subjectName: subjectName || null, createdAt: saved.createdAt },
  });
}

// GET /api/assistant/history: MY last 20 questions only.
export async function history(req, res) {
  const items = await AiQuestion.find({ student: req.user.id }).sort({ createdAt: -1 }).limit(20).populate('subject', 'name');
  res.json({
    success: true,
    data: {
      items: items.map((q) => ({ id: q._id, question: q.question, answer: q.answer, mode: q.mode, subjectName: q.subject?.name || null, createdAt: q.createdAt })),
    },
  });
}

// DELETE /api/assistant/history: clear MY history.
export async function clearHistory(req, res) {
  const { deletedCount } = await AiQuestion.deleteMany({ student: req.user.id });
  res.json({ success: true, data: { deleted: deletedCount } });
}
