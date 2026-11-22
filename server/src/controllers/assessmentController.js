import mongoose from 'mongoose';
import { Assessment, AssessmentResult, Enrollment, Subject, TeachingAssignment } from '../models/index.js';
import { teacherTeachesClassSubject } from '../services/accessService.js';
import { audit } from '../services/auditService.js';
import { notifyUsers } from '../services/notificationService.js';
import { round1 } from '../services/analyticsService.js';
import { httpError } from '../utils/httpError.js';

// Loads an assessment and checks the signed-in teacher teaches that class + subject.
async function loadOwnAssessment(req) {
  const assessment = await Assessment.findById(req.valid.params.id);
  if (!assessment) throw httpError(404, 'Assessment not found.');
  if (!(await teacherTeachesClassSubject(req.user.id, assessment.class, assessment.subject))) {
    throw httpError(403, 'You do not have access to this assessment.');
  }
  return assessment;
}

// POST /api/assessments: create a test for a class + subject the teacher teaches.
export async function createAssessment(req, res) {
  const { classId, subjectId, title, type, date, topics } = req.valid.body;

  if (!(await teacherTeachesClassSubject(req.user.id, classId, subjectId))) {
    throw httpError(403, 'You do not teach this subject in this class.');
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime())) throw httpError(400, 'Some information is missing or invalid.', { date: 'Use a valid date.' });

  // Every chosen topic must belong to this subject, and appear only once.
  const subject = await Subject.findById(subjectId);
  const subjectTopics = new Map(subject.topics.map((t) => [String(t._id), t.name]));
  const seen = new Set();
  for (const [i, t] of topics.entries()) {
    if (!subjectTopics.has(t.topicId)) throw httpError(400, 'Some information is missing or invalid.', { [`topics.${i}.topicId`]: 'This topic is not part of the subject.' });
    if (seen.has(t.topicId)) throw httpError(400, 'Some information is missing or invalid.', { [`topics.${i}.topicId`]: 'Each topic can only be added once.' });
    seen.add(t.topicId);
  }

  const assessment = await Assessment.create({
    title,
    type,
    date: parsedDate,
    class: classId,
    subject: subjectId,
    createdBy: req.user.id,
    topics: topics.map((t) => ({ topic: t.topicId, name: subjectTopics.get(t.topicId), maxMarks: t.maxMarks })),
    totalMax: topics.reduce((sum, t) => sum + t.maxMarks, 0),
  });

  await audit(req.user.id, 'assessment.create', 'Assessment', assessment._id, null, { title, type, date, classId, subjectId, totalMax: assessment.totalMax });
  res.status(201).json({ success: true, data: { assessment } });
}

// GET /api/assessments?classId&subjectId&limit: assessments in the teacher's own class+subject pairs, newest first.
export async function listAssessments(req, res) {
  const { classId, subjectId, limit } = req.valid.query;
  const assignments = await TeachingAssignment.find({ teacher: req.user.id });
  const allowed = new Set(assignments.map((a) => `${a.class}:${a.subject}`));
  const classIds = [...new Set(assignments.map((a) => String(a.class)))];
  if (classIds.length === 0) return res.json({ success: true, data: { assessments: [] } });

  const filter = { class: mongoose.trusted({ $in: classIds }) };
  if (classId) filter.class = classId;
  if (subjectId) filter.subject = subjectId;

  const found = await Assessment.find(filter)
    .sort({ date: -1, createdAt: -1 })
    .populate('class', 'name')
    .populate('subject', 'code name');
  const mine = found.filter((a) => allowed.has(`${a.class._id}:${a.subject._id}`)).slice(0, limit);

  // How many students have marks, and the class average, for each assessment.
  const stats = await AssessmentResult.aggregate([
    { $match: { assessment: { $in: mine.map((a) => a._id) } } },
    {
      $group: {
        _id: '$assessment',
        entered: { $sum: 1 },
        avg: { $avg: { $cond: ['$absent', null, '$percentage'] } }, // $avg ignores null, so absences don't count
      },
    },
  ]);
  const statsById = Object.fromEntries(stats.map((s) => [String(s._id), s]));
  const studentCounts = await Enrollment.aggregate([
    { $match: { class: { $in: [...new Set(mine.map((a) => a.class._id))] } } },
    { $group: { _id: '$class', count: { $sum: 1 } } },
  ]);
  const countByClass = Object.fromEntries(studentCounts.map((c) => [String(c._id), c.count]));

  const assessments = mine.map((a) => ({
    id: a._id,
    title: a.title,
    type: a.type,
    date: a.date,
    classId: a.class._id,
    className: a.class.name,
    subjectId: a.subject._id,
    subjectName: a.subject.name,
    subjectCode: a.subject.code,
    totalMax: a.totalMax,
    topics: a.topics,
    resultsEntered: statsById[String(a._id)]?.entered || 0,
    studentCount: countByClass[String(a.class._id)] || 0,
    classAverage: statsById[String(a._id)]?.avg == null ? null : round1(statsById[String(a._id)].avg),
  }));

  res.json({ success: true, data: { assessments } });
}

// GET /api/assessments/:id: the marks sheet (assessment + students in the class + their saved marks).
export async function getAssessmentSheet(req, res) {
  const assessment = await loadOwnAssessment(req);
  const enrollments = await Enrollment.find({ class: assessment.class }).populate('student', 'name rollNumber status');
  const results = await AssessmentResult.find({ assessment: assessment._id });
  const byStudent = new Map(results.map((r) => [String(r.student), r]));

  const students = enrollments
    .filter((e) => e.student)
    .map((e) => {
      const r = byStudent.get(String(e.student._id));
      return {
        id: e.student._id,
        name: e.student.name,
        rollNumber: e.student.rollNumber,
        status: e.student.status,
        result: r ? { absent: r.absent, topicScores: r.topicScores.map((s) => ({ topicId: s.topic, obtained: s.obtained })), total: r.total, percentage: r.percentage } : null,
      };
    })
    .sort((a, b) => String(a.rollNumber).localeCompare(String(b.rollNumber)));

  res.json({ success: true, data: { assessment, students } });
}

// PUT /api/assessments/:id/results: save marks for one or more students.
// We check EVERY row first; only if all rows are valid do we write anything.
export async function saveResults(req, res) {
  const assessment = await loadOwnAssessment(req);
  const rows = req.valid.body.results;

  const enrolled = new Set((await Enrollment.find({ class: assessment.class })).map((e) => String(e.student)));
  const maxByTopic = new Map(assessment.topics.map((t) => [String(t.topic), t]));
  const fields = {};
  const seenStudents = new Set();

  rows.forEach((row, i) => {
    if (!enrolled.has(row.studentId)) fields[`results.${i}.studentId`] = 'This student is not in the class.';
    if (seenStudents.has(row.studentId)) fields[`results.${i}.studentId`] = 'This student appears twice.';
    seenStudents.add(row.studentId);
    if (row.absent) return; // absent: marks are ignored

    const given = new Map(row.topicScores.map((s) => [s.topicId, s.obtained]));
    if (given.size !== row.topicScores.length) fields[`results.${i}.topicScores`] = 'A topic appears twice.';
    for (const [topicId, t] of maxByTopic) {
      if (!given.has(topicId)) fields[`results.${i}.topicScores`] = `Enter marks for ${t.name}, or mark the student absent.`;
      else if (given.get(topicId) > t.maxMarks) fields[`results.${i}.topicScores`] = `Marks for ${t.name} cannot be more than ${t.maxMarks}.`;
    }
    for (const topicId of given.keys()) {
      if (!maxByTopic.has(topicId)) fields[`results.${i}.topicScores`] = 'A topic is not part of this assessment.';
    }
  });
  if (Object.keys(fields).length) throw httpError(400, 'Some marks are missing or invalid.', fields);

  let saved = 0;
  let unchanged = 0;
  const changedStudents = [];
  for (const row of rows) {
    const topicScores = row.absent
      ? []
      : assessment.topics.map((t) => ({ topic: t.topic, obtained: Math.round(row.topicScores.find((s) => s.topicId === String(t.topic)).obtained * 100) / 100 }));
    const total = topicScores.reduce((sum, s) => sum + s.obtained, 0);
    const next = {
      absent: row.absent,
      topicScores,
      total: Math.round(total * 100) / 100,
      percentage: row.absent ? 0 : round1((total / assessment.totalMax) * 100),
    };

    const existing = await AssessmentResult.findOne({ assessment: assessment._id, student: row.studentId });
    const summary = (r) => ({ absent: r.absent, total: r.total, topicScores: r.topicScores.map((s) => ({ topic: String(s.topic), obtained: s.obtained })) });

    if (existing && JSON.stringify(summary(existing)) === JSON.stringify(summary(next))) {
      unchanged += 1;
      continue;
    }

    const before = existing ? summary(existing) : null;
    const doc = existing || new AssessmentResult({ assessment: assessment._id, student: row.studentId, class: assessment.class, subject: assessment.subject });
    Object.assign(doc, next, { updatedBy: req.user.id });
    await doc.save();
    await audit(req.user.id, existing ? 'result.update' : 'result.create', 'AssessmentResult', doc._id, before, summary(next));
    saved += 1;
    changedStudents.push(row.studentId);
  }

  // Students whose marks were added or changed get a "marks updated" notification (one per assessment).
  if (changedStudents.length) {
    await notifyUsers(changedStudents, {
      type: 'marks',
      title: `Marks updated: ${assessment.title}`,
      body: 'New marks are available. Open My marks to see your topic-wise results.',
      link: '/student/marks',
    });
  }

  res.json({ success: true, data: { saved, unchanged } });
}
