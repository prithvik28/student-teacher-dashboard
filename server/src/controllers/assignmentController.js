import mongoose from 'mongoose';
import { Assignment, Submission, Enrollment, TeachingAssignment } from '../models/index.js';
import { teacherTeachesClassSubject } from '../services/accessService.js';
import { studentStatus } from '../services/assignmentStatus.js';
import { audit } from '../services/auditService.js';
import { httpError } from '../utils/httpError.js';

const invalid = (fields) => httpError(400, 'Some information is missing or invalid.', fields);

// ---------- helpers ----------
async function loadOwnAssignment(req) {
  const a = await Assignment.findById(req.valid.params.id);
  if (!a) throw httpError(404, 'Assignment not found.');
  if (!(await teacherTeachesClassSubject(req.user.id, a.class, a.subject))) throw httpError(403, 'You do not have access to this assignment.');
  return a;
}

// Students may only see published/closed assignments of classes they are enrolled in. Drafts look "not found".
async function loadVisibleAssignment(req) {
  const a = await Assignment.findById(req.valid.params.id).populate('subject', 'name code').populate('class', 'name');
  if (!a || a.status === 'draft') throw httpError(404, 'Assignment not found.');
  if (!(await Enrollment.exists({ student: req.user.id, class: a.class._id }))) throw httpError(403, 'You do not have access to this assignment.');
  return a;
}

const summary = (a) => ({ title: a.title, dueAt: a.dueAt, status: a.status });

// ---------- teacher ----------

// GET /api/assignments: teacher's assignments (all statuses) with submission counts.
export async function listForTeacher(req, res) {
  const { classId, subjectId } = req.valid.query;
  const pairs = await TeachingAssignment.find({ teacher: req.user.id });
  const allowed = new Set(pairs.map((p) => `${p.class}:${p.subject}`));
  const classIds = [...new Set(pairs.map((p) => String(p.class)))];
  if (!classIds.length) return res.json({ success: true, data: { assignments: [] } });

  const filter = { class: mongoose.trusted({ $in: classIds }) };
  if (classId) filter.class = classId;
  if (subjectId) filter.subject = subjectId;
  const found = (await Assignment.find(filter).sort({ dueAt: -1 }).populate('class', 'name').populate('subject', 'name code'))
    .filter((a) => allowed.has(`${a.class._id}:${a.subject._id}`));

  const ids = found.map((a) => a._id);
  const subs = ids.length ? await Submission.find({ assignment: mongoose.trusted({ $in: ids }) }) : [];
  const counts = await Enrollment.aggregate([{ $group: { _id: '$class', n: { $sum: 1 } } }]);
  const studentsByClass = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));

  const assignments = found.map((a) => {
    const mine = subs.filter((s) => String(s.assignment) === String(a._id));
    return {
      id: a._id, title: a.title, status: a.status, dueAt: a.dueAt,
      classId: a.class._id, className: a.class.name, subjectId: a.subject._id, subjectName: a.subject.name,
      submitted: mine.length,
      late: mine.filter((s) => s.submittedAt > a.dueAt).length,
      studentCount: studentsByClass[String(a.class._id)] || 0,
    };
  });
  res.json({ success: true, data: { assignments } });
}

// POST /api/assignments
export async function createAssignment(req, res) {
  const { classId, subjectId, title, instructions, dueAt, publish } = req.valid.body;
  if (!(await teacherTeachesClassSubject(req.user.id, classId, subjectId))) throw httpError(403, 'You do not teach this subject in this class.');
  const due = new Date(dueAt);
  if (publish && due <= new Date()) throw invalid({ dueAt: 'To publish now, the due date must be in the future.' });

  const now = new Date();
  const a = await Assignment.create({
    title, instructions, dueAt: due, class: classId, subject: subjectId, createdBy: req.user.id,
    status: publish ? 'published' : 'draft', publishedAt: publish ? now : undefined,
  });
  await audit(req.user.id, 'assignment.create', 'Assignment', a._id, null, summary(a));
  res.status(201).json({ success: true, data: { assignment: a } });
}

// GET /api/assignments/:id/submissions: the class list with each student's status.
export async function getSubmissions(req, res) {
  const a = await loadOwnAssignment(req);
  const [enrollments, subs] = await Promise.all([
    Enrollment.find({ class: a.class }).populate('student', 'name rollNumber'),
    Submission.find({ assignment: a._id }),
  ]);
  const byStudent = new Map(subs.map((s) => [String(s.student), s]));
  const students = enrollments
    .filter((e) => e.student)
    .map((e) => {
      const s = byStudent.get(String(e.student._id));
      return {
        id: e.student._id, name: e.student.name, rollNumber: e.student.rollNumber,
        status: a.status === 'draft' ? 'not_published' : studentStatus(a, s),
        submittedAt: s?.submittedAt || null, note: s?.note || '', link: s?.link || '',
      };
    })
    .sort((x, y) => String(x.rollNumber).localeCompare(String(y.rollNumber)));
  res.json({ success: true, data: { assignment: a, students } });
}

// PATCH /api/assignments/:id: edit title / instructions / due date (not once closed).
export async function updateAssignment(req, res) {
  const a = await loadOwnAssignment(req);
  if (a.status === 'closed') throw httpError(409, 'This assignment is closed and can no longer be edited.');
  const before = summary(a);
  const { title, instructions, dueAt } = req.valid.body;
  if (dueAt !== undefined) {
    const due = new Date(dueAt);
    if (a.status === 'published' && due <= new Date()) throw invalid({ dueAt: 'The new due date must be in the future.' });
    a.dueAt = due;
  }
  if (title !== undefined) a.title = title;
  if (instructions !== undefined) a.instructions = instructions;
  await a.save();
  await audit(req.user.id, 'assignment.update', 'Assignment', a._id, before, summary(a));
  res.json({ success: true, data: { assignment: a } });
}

// POST /api/assignments/:id/publish  (draft -> published)
export async function publishAssignment(req, res) {
  const a = await loadOwnAssignment(req);
  if (a.status !== 'draft') throw httpError(409, 'Only draft assignments can be published.');
  if (a.dueAt <= new Date()) throw invalid({ dueAt: 'The due date has passed. Change it before publishing.' });
  const before = summary(a);
  a.status = 'published';
  a.publishedAt = new Date();
  await a.save();
  await audit(req.user.id, 'assignment.publish', 'Assignment', a._id, before, summary(a));
  res.json({ success: true, data: { assignment: a } });
}

// POST /api/assignments/:id/close  (published -> closed; no more submissions)
export async function closeAssignment(req, res) {
  const a = await loadOwnAssignment(req);
  if (a.status !== 'published') throw httpError(409, 'Only published assignments can be closed.');
  const before = summary(a);
  a.status = 'closed';
  a.closedAt = new Date();
  await a.save();
  await audit(req.user.id, 'assignment.close', 'Assignment', a._id, before, summary(a));
  res.json({ success: true, data: { assignment: a } });
}

// DELETE /api/assignments/:id: drafts only (students never saw them, so nothing is lost).
export async function deleteAssignment(req, res) {
  const a = await loadOwnAssignment(req);
  if (a.status !== 'draft') throw httpError(409, 'Only drafts can be deleted. Close a published assignment instead.');
  await audit(req.user.id, 'assignment.delete', 'Assignment', a._id, summary(a), null);
  await a.deleteOne();
  res.json({ success: true, data: {} });
}

// ---------- student ----------

// GET /api/assignments/mine: published + closed assignments in my classes, with MY status only.
export async function listForStudent(req, res) {
  const classIds = (await Enrollment.find({ student: req.user.id })).map((e) => e.class);
  const list = classIds.length
    ? await Assignment.find({ class: mongoose.trusted({ $in: classIds }), status: mongoose.trusted({ $in: ['published', 'closed'] }) })
      .sort({ dueAt: 1 }).populate('subject', 'name code').populate('class', 'name')
    : [];
  const subs = await Submission.find({ student: req.user.id });
  const byAssignment = new Map(subs.map((s) => [String(s.assignment), s]));
  const assignments = list.map((a) => {
    const s = byAssignment.get(String(a._id));
    return {
      id: a._id, title: a.title, dueAt: a.dueAt, open: a.status === 'published',
      subjectName: a.subject.name, className: a.class.name,
      status: studentStatus(a, s), submittedAt: s?.submittedAt || null,
    };
  });
  res.json({ success: true, data: { assignments } });
}

// GET /api/assignments/mine/:id
export async function getForStudent(req, res) {
  const a = await loadVisibleAssignment(req);
  const s = await Submission.findOne({ assignment: a._id, student: req.user.id });
  res.json({
    success: true,
    data: {
      assignment: {
        id: a._id, title: a.title, instructions: a.instructions, dueAt: a.dueAt, open: a.status === 'published',
        subjectName: a.subject.name, className: a.class.name,
      },
      submission: s ? { note: s.note, link: s.link, submittedAt: s.submittedAt } : null,
      status: studentStatus(a, s),
    },
  });
}

// PUT /api/assignments/mine/:id/submission: submit or re-submit (only while published).
export async function submit(req, res) {
  const a = await loadVisibleAssignment(req);
  if (a.status !== 'published') throw httpError(409, 'This assignment is closed. Submissions are no longer accepted.');
  const { note, link } = req.valid.body;
  const existing = await Submission.findOne({ assignment: a._id, student: req.user.id });
  const before = existing ? { note: existing.note, link: existing.link, submittedAt: existing.submittedAt } : null;
  const s = existing || new Submission({ assignment: a._id, student: req.user.id });
  Object.assign(s, { note, link, submittedAt: new Date() });
  await s.save();
  await audit(req.user.id, existing ? 'submission.update' : 'submission.create', 'Submission', s._id, before, { note, link, submittedAt: s.submittedAt });
  res.json({ success: true, data: { submission: { note: s.note, link: s.link, submittedAt: s.submittedAt }, status: studentStatus(a, s) } });
}
