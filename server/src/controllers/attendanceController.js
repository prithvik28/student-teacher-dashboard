import mongoose from 'mongoose';
import { AttendanceRecord, Enrollment, Subject, TeachingAssignment } from '../models/index.js';
import { teacherTeachesClassSubject } from '../services/accessService.js';
import { audit } from '../services/auditService.js';
import { todayString, parseDay, classSubjectAttendance, studentAttendance, studentAttendanceHistory, dayString } from '../services/attendanceService.js';
import { scoreBand, atRiskConfig, scoreBands } from '../config/analytics.js';
import { httpError } from '../utils/httpError.js';

const invalid = (field, message) => httpError(400, 'Some information is missing or invalid.', { [field]: message });

async function assertTeachesPair(req) {
  const { classId, subjectId } = req.valid.params;
  if (!(await teacherTeachesClassSubject(req.user.id, classId, subjectId))) {
    throw httpError(403, 'You do not teach this subject in this class.');
  }
  return { classId, subjectId };
}

// A real calendar day, not in the future (in the institution's time zone).
function checkDay(value, field = 'date') {
  const date = parseDay(value);
  if (!date) throw invalid(field, 'Use a valid date (YYYY-MM-DD).');
  if (value > todayString()) throw invalid(field, 'Attendance cannot be marked for a future date.');
  return date;
}

async function roster(classId) {
  const enrollments = await Enrollment.find({ class: classId }).populate('student', 'name rollNumber status');
  return enrollments
    .filter((e) => e.student)
    .map((e) => ({ id: String(e.student._id), name: e.student.name, rollNumber: e.student.rollNumber, accountStatus: e.student.status }))
    .sort((a, b) => String(a.rollNumber).localeCompare(String(b.rollNumber)));
}

// GET /api/attendance/classes/:classId/subjects/:subjectId?date=YYYY-MM-DD
// The register for one day. If nothing is saved yet, everyone defaults to "present".
export async function getRegister(req, res) {
  const { classId, subjectId } = await assertTeachesPair(req);
  const today = todayString();
  const day = req.valid.query.date || today;
  const date = checkDay(day);

  const [students, record] = await Promise.all([roster(classId), AttendanceRecord.findOne({ class: classId, subject: subjectId, date })]);
  const saved = new Map((record?.entries || []).map((e) => [String(e.student), e.status]));
  res.json({
    success: true,
    data: {
      date: day,
      today,
      saved: Boolean(record),
      savedAt: record?.updatedAt || null,
      students: students.map((s) => ({ ...s, status: saved.get(s.id) || 'present' })),
    },
  });
}

// PUT /api/attendance/classes/:classId/subjects/:subjectId  { date, entries: [{ studentId, status }] }
// Saves (creates or replaces) the register for that day. Every enrolled student must have a status.
export async function saveRegister(req, res) {
  const { classId, subjectId } = await assertTeachesPair(req);
  const { date: day, entries } = req.valid.body;
  const date = checkDay(day);

  const enrolled = new Set((await Enrollment.find({ class: classId })).map((e) => String(e.student)));
  const fields = {};
  const seen = new Set();
  entries.forEach((e, i) => {
    if (!enrolled.has(e.studentId)) fields[`entries.${i}.studentId`] = 'This student is not in the class.';
    else if (seen.has(e.studentId)) fields[`entries.${i}.studentId`] = 'This student appears twice.';
    seen.add(e.studentId);
  });
  const missing = [...enrolled].filter((id) => !seen.has(id));
  if (missing.length) fields.entries = `Every student needs a status (${missing.length} missing).`;
  if (Object.keys(fields).length) throw httpError(400, 'Some attendance entries are missing or invalid.', fields);

  const next = entries.map((e) => ({ student: e.studentId, status: e.status }));
  const existing = await AttendanceRecord.findOne({ class: classId, subject: subjectId, date });
  const summary = (list) => list.map((e) => `${e.student}:${e.status}`).sort();
  const counts = (list) => ({ present: list.filter((e) => e.status === 'present').length, late: list.filter((e) => e.status === 'late').length, absent: list.filter((e) => e.status === 'absent').length });

  if (existing && JSON.stringify(summary(existing.entries)) === JSON.stringify(summary(next))) {
    return res.json({ success: true, data: { saved: false, unchanged: true, date: day, ...counts(next) } });
  }

  const before = existing ? { date: day, entries: existing.entries.map((e) => ({ student: String(e.student), status: e.status })) } : null;
  // Upsert: one register per class + subject + day (also guaranteed by the unique index).
  const record = await AttendanceRecord.findOneAndUpdate(
    { class: classId, subject: subjectId, date },
    { $set: { entries: next, teacher: req.user.id } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  );
  await audit(req.user.id, existing ? 'attendance.update' : 'attendance.create', 'AttendanceRecord', record._id, before, { date: day, entries: next.map((e) => ({ student: e.student, status: e.status })) });
  res.status(existing ? 200 : 201).json({ success: true, data: { saved: true, created: !existing, date: day, ...counts(next) } });
}

// GET /api/attendance/classes/:classId/subjects/:subjectId/summary: attendance % per student for the section.
export async function classSummary(req, res) {
  const { classId, subjectId } = await assertTeachesPair(req);
  const [students, att] = await Promise.all([roster(classId), classSubjectAttendance(classId, subjectId)]);
  res.json({
    success: true,
    data: {
      sessions: att.sessions,
      lastDate: att.lastDate,
      students: students.map((s) => {
        const c = att.byStudent.get(s.id) || { sessions: 0, present: 0, late: 0, absent: 0, percentage: null };
        return { ...s, ...c, band: scoreBand(c.percentage) };
      }),
      thresholds: { bands: scoreBands, attendanceBelow: atRiskConfig.attendanceBelow },
    },
  });
}

// GET /api/attendance/me: the signed-in student's OWN attendance per subject and overall.
export async function myAttendance(req, res) {
  const classIds = (await Enrollment.find({ student: req.user.id })).map((e) => e.class);
  const subjectIds = classIds.length ? await TeachingAssignment.distinct('subject', { class: mongoose.trusted({ $in: classIds }) }) : [];
  const subjects = subjectIds.length ? await Subject.find({ _id: mongoose.trusted({ $in: subjectIds }) }).sort({ name: 1 }) : [];
  const att = await studentAttendance(req.user.id, subjectIds);
  res.json({
    success: true,
    data: {
      subjects: subjects.map((s) => {
        const c = att.subjects.get(String(s._id)) || { sessions: 0, present: 0, late: 0, absent: 0, percentage: null };
        return { subjectId: s._id, subjectName: s.name, subjectCode: s.code, ...c, band: scoreBand(c.percentage) };
      }),
      overall: { ...att.overall, band: scoreBand(att.overall.percentage) },
      thresholds: { bands: scoreBands, attendanceBelow: atRiskConfig.attendanceBelow },
    },
  });
}


// GET /api/attendance/me/history?subjectId=&month=YYYY-MM&date=YYYY-MM-DD
// The signed-in student's OWN attendance, one row per recorded class (date, subject, status), newest first.
// Scoped to the same subjects as /attendance/me so the rows match the summary counts.
export async function myAttendanceHistory(req, res) {
  const { subjectId, month, date } = req.valid.query;
  let from;
  let to;
  if (date) {
    from = parseDay(date);
    if (!from) throw invalid('date', 'Use a valid date (YYYY-MM-DD).');
    to = new Date(from.getTime() + 86400000);
  } else if (month) {
    const [y, m] = month.split('-').map(Number);
    from = new Date(Date.UTC(y, m - 1, 1));
    to = new Date(Date.UTC(y, m, 1));
  }
  const classIds = (await Enrollment.find({ student: req.user.id })).map((e) => e.class);
  const subjectIds = classIds.length ? await TeachingAssignment.distinct('subject', { class: mongoose.trusted({ $in: classIds }) }) : [];
  const subjects = subjectIds.length ? await Subject.find({ _id: mongoose.trusted({ $in: subjectIds }) }).sort({ name: 1 }) : [];
  const names = new Map(subjects.map((s) => [String(s._id), s]));
  const [rows, all] = await Promise.all([
    studentAttendanceHistory(req.user.id, { subjectIds, subjectId, from, to }),
    AttendanceRecord.find({ 'entries.student': req.user.id, subject: mongoose.trusted({ $in: subjectIds }) }).select('date').lean(),
  ]);
  const months = [...new Set(all.map((r) => dayString(r.date).slice(0, 7)))].sort().reverse();
  res.json({
    success: true,
    data: {
      records: rows.map((r) => ({ ...r, subjectName: names.get(r.subjectId)?.name || 'Subject', subjectCode: names.get(r.subjectId)?.code || '' })),
      total: rows.length,
      subjects: subjects.map((s) => ({ subjectId: s._id, subjectName: s.name, subjectCode: s.code })),
      months,
      filters: { subjectId: subjectId || null, month: date ? null : month || null, date: date || null },
    },
  });
}
