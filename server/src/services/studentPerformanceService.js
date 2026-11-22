import mongoose from 'mongoose';
import { Assessment, AssessmentResult, ClassGroup, Enrollment, Subject, TeachingAssignment, User } from '../models/index.js';
import { overall, topicBreakdown, round1 } from './analyticsService.js';
import { studentAttendance } from './attendanceService.js';
import { scoreBand, gradeFor, scoreBands } from '../config/analytics.js';
import { suggestionsFor, FOCUS } from '../config/studyPlanTemplates.js';

// Shared by the subject-average chart, the study plan and the report card.
// Callers MUST check permission first. subjectIds (optional) limits the result, e.g. to a teacher's own subjects.

// Subjects a teacher teaches in any of this student's classes (a teacher's view of a student is limited to these).
export async function teacherSubjectIdsForStudent(teacherId, studentId) {
  const classIds = (await Enrollment.find({ student: studentId })).map((e) => e.class);
  if (!classIds.length) return [];
  const ids = await TeachingAssignment.distinct('subject', { teacher: teacherId, class: mongoose.trusted({ $in: classIds }) });
  return ids.map(String);
}

// Per subject: overall %, topics, class average. One row per subject taught in the student's class(es).
export async function studentSubjects(studentId, { subjectIds } = {}) {
  const classIds = (await Enrollment.find({ student: studentId })).map((e) => e.class);
  if (!classIds.length) return [];
  let taught = (await TeachingAssignment.distinct('subject', { class: mongoose.trusted({ $in: classIds }) })).map(String);
  if (subjectIds) taught = taught.filter((id) => subjectIds.map(String).includes(id));
  if (!taught.length) return [];

  const [subjects, assessments] = await Promise.all([
    Subject.find({ _id: mongoose.trusted({ $in: taught }) }).sort({ name: 1 }).lean(),
    Assessment.find({ class: mongoose.trusted({ $in: classIds }), subject: mongoose.trusted({ $in: taught }) }).lean(),
  ]);
  const ids = assessments.map((a) => a._id);
  // All results in these assessments (small: one class), for the class average. The student's own come from the same list.
  const results = ids.length ? await AssessmentResult.find({ assessment: mongoose.trusted({ $in: ids }) }).select('assessment student absent total topicScores').lean() : [];
  const maxById = new Map(assessments.map((a) => [String(a._id), a.totalMax]));

  return subjects.map((s) => {
    const sa = assessments.filter((a) => String(a.subject) === String(s._id));
    const saIds = new Set(sa.map((a) => String(a._id)));
    const inSubject = results.filter((r) => saIds.has(String(r.assessment)));
    const mine = inSubject.filter((r) => String(r.student) === String(studentId));
    const o = overall(sa, mine);
    // Class average = all marks obtained in the class ÷ all max marks (absences skipped).
    let obtained = 0;
    let max = 0;
    for (const r of inSubject) {
      if (r.absent) continue;
      obtained += r.total;
      max += maxById.get(String(r.assessment)) || 0;
    }
    return {
      subjectId: String(s._id),
      subjectName: s.name,
      subjectCode: s.code,
      average: o.percentage,
      assessmentCount: o.assessmentCount,
      band: scoreBand(o.percentage),
      classAverage: max ? round1((obtained / max) * 100) : null,
      topics: topicBreakdown(sa, mine).map((t) => ({ ...t, band: scoreBand(t.percentage) })),
    };
  });
}

// Weakest topics per subject (lowest topic %), each with a focus line and 3 practice suggestions.
export function buildStudyPlan(subjects, perSubject = 2) {
  return subjects
    .filter((s) => s.topics.length > 0)
    .map((s) => ({
      subjectId: s.subjectId,
      subjectName: s.subjectName,
      subjectCode: s.subjectCode,
      average: s.average,
      band: s.band,
      topics: [...s.topics]
        .sort((a, b) => a.percentage - b.percentage || a.name.localeCompare(b.name))
        .slice(0, perSubject)
        .map((t) => ({ topicId: t.topicId, name: t.name, percentage: t.percentage, assessmentCount: t.assessmentCount, band: t.band, focus: FOCUS[t.band], suggestions: suggestionsFor(t.name) })),
    }));
}

// Everything the PDF report card shows.
export async function reportCardData(studentId, { subjectIds, scopeNote } = {}) {
  const student = await User.findOne({ _id: studentId, role: 'student' }).lean();
  if (!student) return null;
  const enrollment = await Enrollment.findOne({ student: studentId }).lean();
  const cls = enrollment ? await ClassGroup.findById(enrollment.class).lean() : null;
  const subjects = await studentSubjects(studentId, { subjectIds });
  const att = await studentAttendance(studentId, subjects.map((s) => s.subjectId));

  const rows = subjects.map((s) => {
    const g = gradeFor(s.average);
    const a = att.subjects.get(s.subjectId);
    return { subjectName: s.subjectName, subjectCode: s.subjectCode, average: s.average, band: s.band, grade: g.grade, remark: g.remark, attendance: a ? a.percentage : null };
  });
  const withMarks = rows.filter((r) => r.average !== null);
  const overallAverage = withMarks.length ? round1(withMarks.reduce((s, r) => s + r.average, 0) / withMarks.length) : null;
  // Weak topics: below the "good" line, weakest first (max 6).
  const weakTopics = subjects
    .flatMap((s) => s.topics.filter((t) => t.percentage < scoreBands.satisfactoryMin).map((t) => ({ subjectName: s.subjectName, name: t.name, percentage: t.percentage, band: t.band })))
    .sort((a, b) => a.percentage - b.percentage)
    .slice(0, 6);

  return {
    student: { name: student.name, rollNumber: student.rollNumber || '—' },
    section: cls?.name || '—',
    academicYear: cls?.academicYear || '—',
    rows,
    overallAverage,
    overallGrade: gradeFor(overallAverage).grade,
    attendanceOverall: att.overall.percentage,
    weakTopics,
    scopeNote: scopeNote || null,
    generatedAt: new Date(),
  };
}
