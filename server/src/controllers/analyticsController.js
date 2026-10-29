import mongoose from 'mongoose';
import { Assessment, AssessmentResult, Enrollment, Subject, TeachingAssignment } from '../models/index.js';
import { teacherTeachesClassSubject, teacherTeachesClass, canAccessStudent } from '../services/accessService.js';
import { studentSubjects, teacherSubjectIdsForStudent } from '../services/studentPerformanceService.js';
import { studentAttendance } from '../services/attendanceService.js';
import { atRiskForTeacher } from '../services/atRiskService.js';
import { topicBreakdown, overall, trend } from '../services/analyticsService.js';
import { computeClassSubject } from '../services/classAnalytics.js';
import { analyticsConfig, atRiskConfig, scoreBands } from '../config/analytics.js';
import { httpError } from '../utils/httpError.js';

// GET /api/analytics/me: a student's OWN performance, per subject. The student id comes from the session, never the URL.
export async function myAnalytics(req, res) {
  const classIds = (await Enrollment.find({ student: req.user.id })).map((e) => e.class);
  const assessments = classIds.length ? await Assessment.find({ class: mongoose.trusted({ $in: classIds }) }) : [];
  const results = await AssessmentResult.find({ student: req.user.id });
  const subjectIds = [...new Set(assessments.map((a) => String(a.subject)))];
  const subjects = subjectIds.length ? await Subject.find({ _id: mongoose.trusted({ $in: subjectIds }) }) : [];

  const bySubject = subjects
    .map((s) => {
      const sa = assessments.filter((a) => String(a.subject) === String(s._id));
      const ids = new Set(sa.map((a) => String(a._id)));
      const sr = results.filter((r) => ids.has(String(r.assessment)));
      const byId = new Map(sa.map((a) => [String(a._id), a]));
      return {
        subjectId: s._id,
        subjectName: s.name,
        subjectCode: s.code,
        overall: overall(sa, sr),
        topics: topicBreakdown(sa, sr),
        trend: trend(sa, sr),
        results: sr
          .map((r) => {
            const a = byId.get(String(r.assessment));
            return {
              assessmentId: a._id,
              title: a.title,
              type: a.type,
              date: a.date,
              absent: r.absent,
              total: r.total,
              totalMax: a.totalMax,
              percentage: r.absent ? null : r.percentage,
              topicScores: a.topics.map((t) => ({ name: t.name, maxMarks: t.maxMarks, obtained: r.topicScores.find((x) => String(x.topic) === String(t.topic))?.obtained ?? null })),
            };
          })
          .sort((x, y) => new Date(y.date) - new Date(x.date)),
      };
    })
    .sort((a, b) => a.subjectName.localeCompare(b.subjectName));

  res.json({ success: true, data: { subjects: bySubject, thresholds: analyticsConfig } });
}

// GET /api/analytics/classes/:classId/subjects/:subjectId: teacher view of one class + subject.
export async function classSubjectAnalytics(req, res) {
  const { classId, subjectId } = req.valid.params;
  if (!(await teacherTeachesClassSubject(req.user.id, classId, subjectId))) {
    throw httpError(403, 'You do not teach this subject in this class.');
  }
  res.json({ success: true, data: await computeClassSubject(classId, subjectId) });
}

// GET /api/analytics/teacher-overview: short summary across all of the teacher's class+subject pairs (for the dashboard).
export async function teacherOverview(req, res) {
  const assignments = await TeachingAssignment.find({ teacher: req.user.id }).populate('class', 'name').populate('subject', 'name code');
  const topicsNeedingAttention = [];
  const studentsMayBenefit = [];

  for (const a of assignments) {
    const data = await computeClassSubject(a.class._id, a.subject._id);
    const where = { classId: a.class._id, className: a.class.name, subjectId: a.subject._id, subjectName: a.subject.name };
    for (const t of data.topics) {
      if (t.category === 'needs_support' || t.category === 'needs_improvement') topicsNeedingAttention.push({ ...where, topic: t.name, percentage: t.percentage, category: t.category });
    }
    for (const s of data.students) {
      if (s.mayBenefitFromSupport) studentsMayBenefit.push({ ...where, studentId: s.id, name: s.name, overall: s.overall, supportTopics: s.supportTopics });
    }
  }
  topicsNeedingAttention.sort((x, y) => x.percentage - y.percentage);
  res.json({ success: true, data: { topicsNeedingAttention, studentsMayBenefit } });
}

// ---- Milestone 8a ----
const averagesOnly = (subjects) => subjects.map(({ topics, ...rest }) => rest); // the chart needs no topic detail

// GET /api/analytics/me/subject-averages: the student's average % in every subject + the class average.
export async function mySubjectAverages(req, res) {
  const subjects = await studentSubjects(req.user.id);
  res.json({ success: true, data: { subjects: averagesOnly(subjects), bands: scoreBands } });
}

// GET /api/analytics/students/:id/subject-averages: teacher view of one student, ONLY the subjects they teach that student.
export async function studentSubjectAverages(req, res) {
  const studentId = req.valid.params.id;
  if (!(await canAccessStudent(req.user, studentId))) throw httpError(403, 'You do not have access to this student.');
  const subjectIds = await teacherSubjectIdsForStudent(req.user.id, studentId);
  const subjects = await studentSubjects(studentId, { subjectIds });
  const att = await studentAttendance(studentId, subjectIds);
  res.json({
    success: true,
    data: {
      subjects: averagesOnly(subjects).map((s) => ({ ...s, attendance: att.subjects.get(s.subjectId)?.percentage ?? null })),
      bands: scoreBands,
      scope: 'Only the subject(s) you teach this student.',
    },
  });
}

// GET /api/analytics/at-risk?classId&subjectId: at-risk students in the teacher's OWN sections / subject.
export async function atRisk(req, res) {
  const { classId, subjectId } = req.valid.query;
  if (classId && subjectId && !(await teacherTeachesClassSubject(req.user.id, classId, subjectId))) {
    throw httpError(403, 'You do not teach this subject in this class.');
  }
  if (classId && !subjectId && !(await teacherTeachesClass(req.user.id, classId))) {
    throw httpError(403, 'You do not teach this class.');
  }
  const { students, pairs } = await atRiskForTeacher(req.user.id, { classId, subjectId });
  res.json({ success: true, data: { students, pairsChecked: pairs, rules: atRiskConfig } });
}
