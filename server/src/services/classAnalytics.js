import mongoose from 'mongoose';
import { Assessment, AssessmentResult, Enrollment } from '../models/index.js';
import { topicBreakdown, overall, trend, round1 } from './analyticsService.js';
import { analyticsConfig } from '../config/analytics.js';

// Full analytics for one class + one subject. Callers MUST check permission first.
export async function computeClassSubject(classId, subjectId) {
  const assessments = await Assessment.find({ class: classId, subject: subjectId }).sort({ date: 1 });
  const ids = assessments.map((a) => a._id);
  const [results, enrollments] = await Promise.all([
    ids.length ? AssessmentResult.find({ assessment: mongoose.trusted({ $in: ids }) }) : [],
    Enrollment.find({ class: classId }).populate('student', 'name rollNumber'),
  ]);

  const topics = topicBreakdown(assessments, results);

  const assessmentSummaries = assessments.map((a) => {
    const rs = results.filter((r) => String(r.assessment) === String(a._id));
    const present = rs.filter((r) => !r.absent);
    return {
      id: a._id,
      title: a.title,
      date: a.date,
      totalMax: a.totalMax,
      entered: rs.length,
      absent: rs.length - present.length,
      average: present.length ? round1(present.reduce((s, r) => s + r.percentage, 0) / present.length) : null,
    };
  });

  const students = enrollments
    .filter((e) => e.student)
    .map((e) => {
      const mine = results.filter((r) => String(r.student) === String(e.student._id));
      const t = topicBreakdown(assessments, mine);
      const o = overall(assessments, mine);
      const supportTopics = t.filter((x) => x.category === 'needs_support').map((x) => x.name);
      const lowOverall = o.percentage !== null && o.assessmentCount >= analyticsConfig.minAssessments && o.percentage < analyticsConfig.improvementMin;
      return {
        id: e.student._id,
        name: e.student.name,
        rollNumber: e.student.rollNumber,
        overall: o.percentage,
        assessmentsTaken: o.assessmentCount,
        topics: t,
        supportTopics,
        mayBenefitFromSupport: supportTopics.length > 0 || lowOverall,
      };
    })
    .sort((a, b) => String(a.rollNumber).localeCompare(String(b.rollNumber)));

  return { topics, assessments: assessmentSummaries, students, thresholds: analyticsConfig };
}

export { trend };
