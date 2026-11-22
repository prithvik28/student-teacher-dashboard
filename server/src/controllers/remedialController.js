import mongoose from 'mongoose';
import { Assignment, Enrollment, Subject, Submission } from '../models/index.js';
import { teacherTeachesClassSubject } from '../services/accessService.js';
import { remedialOverview, remedialProgress, classTopicPercentages } from '../services/remedialService.js';
import { studentSubjects } from '../services/studentPerformanceService.js';
import { studentStatus } from '../services/assignmentStatus.js';
import { notifyUsers } from '../services/notificationService.js';
import { audit } from '../services/auditService.js';
import { suggestionsFor } from '../config/studyPlanTemplates.js';
import { scoreBands, analyticsConfig } from '../config/analytics.js';
import { httpError } from '../utils/httpError.js';

async function checkTeacher(req, classId, subjectId) {
  if (!(await teacherTeachesClassSubject(req.user.id, classId, subjectId))) throw httpError(403, 'You do not teach this subject in this class.');
}

// GET /api/remedial/overview?classId&subjectId (teacher): students grouped by weak topic + suggested work.
export async function overview(req, res) {
  const { classId, subjectId } = req.valid.query;
  await checkTeacher(req, classId, subjectId);
  res.json({ success: true, data: await remedialOverview(classId, subjectId) });
}

// GET /api/remedial/progress?classId&subjectId (teacher): completion + before/after for each remedial assignment.
export async function progress(req, res) {
  const { classId, subjectId } = req.valid.query;
  await checkTeacher(req, classId, subjectId);
  res.json({ success: true, data: { items: await remedialProgress(classId, subjectId) } });
}

// POST /api/remedial/assign (teacher): the teacher has reviewed/edited the suggestion and approves it.
// Creates ONE published remedial assignment for the chosen students only, skipping students who already
// have open remedial work on this topic (no duplicates), records their current topic % and notifies them.
export async function assign(req, res) {
  const { classId, subjectId, topicId, studentIds, title, instructions, dueAt, maxMarks } = req.valid.body;
  await checkTeacher(req, classId, subjectId);
  const due = new Date(dueAt);
  if (due <= new Date()) throw httpError(400, 'Some information is missing or invalid.', { dueAt: 'The due date must be in the future.' });

  const subject = await Subject.findById(subjectId).lean();
  const topic = subject?.topics?.find((t) => String(t._id) === topicId);
  if (!topic) throw httpError(400, 'Some information is missing or invalid.', { topicId: 'This topic is not part of the subject.' });

  // Only students of this class can be chosen.
  const enrolled = new Set((await Enrollment.find({ class: classId, student: mongoose.trusted({ $in: studentIds }) }).select('student').lean()).map((e) => String(e.student)));
  const notInClass = studentIds.filter((id) => !enrolled.has(id));
  if (notInClass.length) throw httpError(400, 'Some chosen students are not in this class.');

  const open = await Assignment.find({ class: classId, subject: subjectId, kind: 'remedial', topic: topicId, status: 'published' }).select('targetStudents').lean();
  const already = new Set(open.flatMap((a) => a.targetStudents.map(String)));
  const chosen = [...new Set(studentIds)].filter((id) => !already.has(id));
  if (!chosen.length) throw httpError(409, 'All chosen students already have open remedial work for this topic.');

  const perStudent = await classTopicPercentages(classId, subjectId);
  const baseline = chosen.map((id) => ({ student: id, percentage: perStudent.get(id)?.get(topicId)?.percentage ?? null }));

  const a = await Assignment.create({
    title, instructions, dueAt: due, class: classId, subject: subjectId, createdBy: req.user.id,
    status: 'published', publishedAt: new Date(), kind: 'remedial', targetStudents: chosen,
    topic: topic._id, topicName: topic.name, baseline, maxMarks,
  });
  await notifyUsers(chosen, {
    type: 'remedial',
    title: `Extra practice for ${topic.name}`,
    body: `Your ${subject.name} teacher shared some practice to help you strengthen ${topic.name}. You can do it at your own pace before the due date.`,
    link: `/student/assignments/${a._id}`,
  });
  await audit(req.user.id, 'remedial.assign', 'Assignment', a._id, null, { title, topic: topic.name, students: chosen.length });
  res.status(201).json({ success: true, data: { assignment: { id: a._id, title: a.title }, assigned: chosen.length, skipped: studentIds.length - chosen.length } });
}

// GET /api/remedial/me (student): MY topics below the remedial level, practice ideas, and my remedial work.
// Encouraging wording only: this page is private to the student.
export async function mine(req, res) {
  const subjects = await studentSubjects(req.user.id);
  const weakTopics = subjects.flatMap((s) => s.topics
    .filter((t) => t.percentage !== null && t.assessmentCount >= analyticsConfig.minAssessments && t.percentage < scoreBands.remedialBelow)
    .map((t) => ({ subjectId: s.subjectId, subjectName: s.subjectName, topicId: String(t.topicId), name: t.name, percentage: t.percentage, suggestions: suggestionsFor(t.name) })))
    .sort((a, b) => a.percentage - b.percentage);
  const improveTopics = subjects.flatMap((s) => s.topics
    .filter((t) => t.percentage !== null && t.assessmentCount >= analyticsConfig.minAssessments && t.percentage >= scoreBands.remedialBelow && t.percentage < scoreBands.satisfactoryMin)
    .map((t) => ({ subjectName: s.subjectName, name: t.name, percentage: t.percentage })));

  const assignments = await Assignment.find({ kind: 'remedial', targetStudents: req.user.id, status: mongoose.trusted({ $in: ['published', 'closed'] }) })
    .sort({ dueAt: 1 }).populate('subject', 'name').lean();
  const subs = await Submission.find({ student: req.user.id, assignment: mongoose.trusted({ $in: assignments.map((a) => a._id) }) }).lean();
  const nowPct = new Map(subjects.flatMap((s) => s.topics.map((t) => [String(t.topicId), t.percentage])));
  const work = assignments.map((a) => {
    const sub = subs.find((s) => String(s.assignment) === String(a._id));
    const before = a.baseline.find((b) => String(b.student) === req.user.id)?.percentage ?? null;
    const now = nowPct.get(String(a.topic)) ?? null;
    return {
      id: a._id, title: a.title, subjectName: a.subject?.name, topicName: a.topicName, dueAt: a.dueAt,
      status: studentStatus(a, sub), before, now,
      change: before !== null && now !== null ? Math.round((now - before) * 10) / 10 : null,
    };
  });
  res.json({ success: true, data: { weakTopics, improveTopics, assignments: work, thresholds: scoreBands } });
}
