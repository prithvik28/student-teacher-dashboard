import mongoose from 'mongoose';
import { Assessment, AssessmentResult, Assignment, Enrollment, Submission, Subject } from '../models/index.js';
import { topicBreakdown } from './analyticsService.js';
import { scoreBands, analyticsConfig } from '../config/analytics.js';
import { suggestionsFor } from '../config/studyPlanTemplates.js';
import { studentStatus } from './assignmentStatus.js';

// Remedial learning, step by step:
//  1. Work out every student's percentage in every topic of one class + subject.
//  2. Topics below the remedial level (default 40%) are "weak" for that student.
//  3. Group students by weak topic, so the teacher sees who needs help with what.
//  4. Suggest a remedial assignment (title + practice tasks) for each group.
//  5. The teacher reviews/edits it and assigns it ONLY to the chosen students.
//  6. Students are notified; completion is tracked; topic % before vs now is compared.
// The list of weak students is shown only to their own teachers, never to other students.

// Topic % for every student in a class+subject: Map(studentId -> Map(topicId -> {name, percentage, assessmentCount}))
export async function classTopicPercentages(classId, subjectId) {
  const assessments = await Assessment.find({ class: classId, subject: subjectId }).lean();
  const ids = assessments.map((a) => a._id);
  const results = ids.length ? await AssessmentResult.find({ assessment: mongoose.trusted({ $in: ids }) }).lean() : [];
  const byStudent = new Map();
  for (const r of results) {
    const k = String(r.student);
    if (!byStudent.has(k)) byStudent.set(k, []);
    byStudent.get(k).push(r);
  }
  const out = new Map();
  for (const [studentId, rs] of byStudent) {
    out.set(studentId, new Map(topicBreakdown(assessments, rs).map((t) => [String(t.topicId), t])));
  }
  return out;
}

export function recommendationFor(topicName, subjectName) {
  const tasks = suggestionsFor(topicName);
  return {
    title: `Remedial practice: ${topicName}`,
    instructions: [
      `This practice will help you strengthen ${topicName} (${subjectName}). Take your time; it is about understanding, not speed.`,
      '',
      ...tasks.map((t, i) => `${i + 1}. ${t}`),
      '',
      'Write your answers or upload a link (e.g. Google Drive) when you are done. Ask your teacher if anything is unclear.',
    ].join('\n'),
  };
}

// Teacher view: weak topics with the students below the remedial level, plus existing remedial work for each topic.
export async function remedialOverview(classId, subjectId) {
  const [subject, enrollments, perStudent, remedials] = await Promise.all([
    Subject.findById(subjectId).lean(),
    Enrollment.find({ class: classId }).populate('student', 'name rollNumber status').lean(),
    classTopicPercentages(classId, subjectId),
    Assignment.find({ class: classId, subject: subjectId, kind: 'remedial' }).sort({ createdAt: -1 }).lean(),
  ]);
  const students = new Map(enrollments.filter((e) => e.student).map((e) => [String(e.student._id), e.student]));
  const groups = new Map(); // topicId -> group

  for (const [studentId, topics] of perStudent) {
    const st = students.get(studentId);
    if (!st) continue;
    for (const [topicId, t] of topics) {
      if (t.percentage === null || t.assessmentCount < analyticsConfig.minAssessments || t.percentage >= scoreBands.remedialBelow) continue;
      if (!groups.has(topicId)) groups.set(topicId, { topicId, topicName: t.name, students: [] });
      groups.get(topicId).students.push({ id: studentId, name: st.name, rollNumber: st.rollNumber, percentage: t.percentage, assessmentCount: t.assessmentCount });
    }
  }

  // Students who already have OPEN remedial work for a topic are marked, so the teacher does not assign it twice.
  const openByTopic = new Map();
  for (const a of remedials) {
    if (a.status !== 'published') continue;
    const k = String(a.topic);
    if (!openByTopic.has(k)) openByTopic.set(k, new Set());
    a.targetStudents.forEach((s) => openByTopic.get(k).add(String(s)));
  }

  const list = [...groups.values()].map((g) => ({
    ...g,
    students: g.students
      .map((s) => ({ ...s, alreadyAssigned: openByTopic.get(g.topicId)?.has(s.id) || false }))
      .sort((a, b) => a.percentage - b.percentage),
    recommendation: recommendationFor(g.topicName, subject?.name || ''),
  })).sort((a, b) => b.students.length - a.students.length || a.topicName.localeCompare(b.topicName));

  return { subjectName: subject?.name || '', thresholds: { ...scoreBands, minAssessments: analyticsConfig.minAssessments }, groups: list };
}

// Progress of remedial assignments: completion + topic % before (when assigned) vs now.
export async function remedialProgress(classId, subjectId) {
  const [remedials, perStudent] = await Promise.all([
    Assignment.find({ class: classId, subject: subjectId, kind: 'remedial', status: mongoose.trusted({ $in: ['published', 'closed'] }) })
      .sort({ createdAt: -1 }).populate('targetStudents', 'name rollNumber').lean(),
    classTopicPercentages(classId, subjectId),
  ]);
  const ids = remedials.map((a) => a._id);
  const subs = ids.length ? await Submission.find({ assignment: mongoose.trusted({ $in: ids }) }).lean() : [];
  return remedials.map((a) => {
    const base = new Map(a.baseline.map((b) => [String(b.student), b.percentage]));
    const rows = a.targetStudents.map((st) => {
      const sub = subs.find((s) => String(s.assignment) === String(a._id) && String(s.student) === String(st._id));
      const now = perStudent.get(String(st._id))?.get(String(a.topic))?.percentage ?? null;
      const before = base.has(String(st._id)) ? base.get(String(st._id)) : null;
      return {
        id: st._id, name: st.name, rollNumber: st.rollNumber,
        status: studentStatus(a, sub),
        before, now,
        change: before !== null && now !== null ? Math.round((now - before) * 10) / 10 : null,
      };
    });
    const done = rows.filter((r) => r.status === 'submitted' || r.status === 'submitted_late').length;
    const changes = rows.map((r) => r.change).filter((c) => c !== null);
    return {
      id: a._id, title: a.title, topicName: a.topicName, dueAt: a.dueAt, status: a.status, createdAt: a.createdAt,
      assigned: rows.length, completed: done,
      averageChange: changes.length ? Math.round((changes.reduce((s, c) => s + c, 0) / changes.length) * 10) / 10 : null,
      students: rows,
    };
  });
}
