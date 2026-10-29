import mongoose from 'mongoose';
import { Assessment, AssessmentResult, Assignment, Enrollment, Submission, TeachingAssignment } from '../models/index.js';
import { overall, trend, round1 } from './analyticsService.js';
import { classSubjectAttendance } from './attendanceService.js';
import { studentStatus } from './assignmentStatus.js';
import { analyticsConfig, atRiskConfig } from '../config/analytics.js';

// PURE: which at-risk rules does one student match in one subject?
// input: { overall: { percentage, assessmentCount }, trend: [{ percentage|null }], attendance: { sessions, percentage }, missed }
export function atRiskReasons(input, cfg = atRiskConfig, minAssessments = analyticsConfig.minAssessments) {
  const reasons = [];
  const o = input.overall || {};
  if (o.percentage !== null && o.percentage !== undefined && o.assessmentCount >= minAssessments && o.percentage < cfg.lowScoreBelow) {
    reasons.push({ code: 'low_score', label: 'Low marks', detail: `Overall ${o.percentage}% (below ${cfg.lowScoreBelow}%)` });
  }

  const sat = (input.trend || []).filter((p) => p.percentage !== null && p.percentage !== undefined);
  if (sat.length >= 2) {
    const latest = sat[sat.length - 1].percentage;
    const earlier = sat.slice(0, -1);
    const previousAverage = round1(earlier.reduce((s, p) => s + p.percentage, 0) / earlier.length);
    if (previousAverage - latest >= cfg.fallingDrop) {
      reasons.push({ code: 'falling_trend', label: 'Falling marks', detail: `Latest ${latest}% vs earlier average ${previousAverage}%` });
    }
  }

  const a = input.attendance || {};
  if (a.percentage !== null && a.percentage !== undefined && a.sessions >= cfg.minAttendanceSessions && a.percentage < cfg.attendanceBelow) {
    reasons.push({ code: 'low_attendance', label: 'Low attendance', detail: `${a.percentage}% of ${a.sessions} classes (below ${cfg.attendanceBelow}%)` });
  }

  if ((input.missed || 0) >= cfg.missedAssignments) {
    reasons.push({ code: 'missed_assignments', label: 'Missed assignments', detail: `${input.missed} missed assignments` });
  }

  const severity = reasons.reduce((s, r) => s + (cfg.weights[r.code] || 1), 0);
  const level = severity >= 5 ? 'high' : severity >= 3 ? 'medium' : 'low';
  // Badges in severity order too (heaviest reason first).
  reasons.sort((x, y) => (cfg.weights[y.code] || 1) - (cfg.weights[x.code] || 1));
  return { reasons, severity, level };
}

// At-risk students in ONE class + subject. Callers MUST check permission first.
export async function atRiskForPair({ classId, className, subjectId, subjectName }, now = new Date()) {
  const [assessments, enrollments, attendance, assignments] = await Promise.all([
    Assessment.find({ class: classId, subject: subjectId }).sort({ date: 1 }).lean(),
    Enrollment.find({ class: classId }).populate('student', 'name rollNumber status'),
    classSubjectAttendance(classId, subjectId),
    Assignment.find({ class: classId, subject: subjectId, status: mongoose.trusted({ $in: ['published', 'closed'] }) }).lean(),
  ]);
  const ids = assessments.map((a) => a._id);
  const [results, submissions] = await Promise.all([
    ids.length ? AssessmentResult.find({ assessment: mongoose.trusted({ $in: ids }) }).lean() : [],
    assignments.length ? Submission.find({ assignment: mongoose.trusted({ $in: assignments.map((a) => a._id) }) }).select('assignment student submittedAt').lean() : [],
  ]);
  const submitted = new Map(submissions.map((s) => [`${s.assignment}:${s.student}`, s]));

  const flagged = [];
  for (const e of enrollments) {
    if (!e.student || e.student.status !== 'active') continue;
    const sid = String(e.student._id);
    const mine = results.filter((r) => String(r.student) === sid);
    const o = overall(assessments, mine);
    const t = trend(assessments, mine);
    const att = attendance.byStudent.get(sid) || { sessions: 0, percentage: null };
    const missed = assignments.filter((a) => studentStatus(a, submitted.get(`${a._id}:${sid}`), now) === 'missed').length;
    const verdict = atRiskReasons({ overall: o, trend: t, attendance: att, missed });
    if (verdict.reasons.length === 0) continue;
    const sat = t.filter((p) => p.percentage !== null);
    flagged.push({
      studentId: sid,
      name: e.student.name,
      rollNumber: e.student.rollNumber,
      classId: String(classId),
      className,
      subjectId: String(subjectId),
      subjectName,
      overall: o.percentage,
      latest: sat.length ? sat[sat.length - 1].percentage : null,
      attendance: att.percentage,
      attendanceSessions: att.sessions,
      missed,
      ...verdict,
    });
  }
  return flagged;
}

// All at-risk students across the teacher's OWN class + subject pairs (optionally one class / subject).
// The scope comes from TeachingAssignment, so another teacher's sections can never appear.
export async function atRiskForTeacher(teacherId, { classId, subjectId } = {}) {
  const filter = { teacher: teacherId };
  if (classId) filter.class = classId;
  if (subjectId) filter.subject = subjectId;
  const pairs = await TeachingAssignment.find(filter).populate('class', 'name').populate('subject', 'name');
  const all = [];
  for (const p of pairs) {
    all.push(...(await atRiskForPair({ classId: p.class._id, className: p.class.name, subjectId: p.subject._id, subjectName: p.subject.name })));
  }
  // Most serious first: severity points, then number of reasons, then lowest overall.
  all.sort((a, b) => b.severity - a.severity || b.reasons.length - a.reasons.length || (a.overall ?? 101) - (b.overall ?? 101) || String(a.rollNumber).localeCompare(String(b.rollNumber)));
  return { students: all, pairs: pairs.length };
}
