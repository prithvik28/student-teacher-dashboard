// Builds the FAKE demo dataset. Used by the seed script and by the automated tests.
// Every name and email here is invented. *.demo.local addresses cannot receive mail.
import bcrypt from 'bcryptjs';
import { Counter, User, ClassGroup, Subject, Enrollment, TeachingAssignment, Assessment, AssessmentResult, AuditLog, Assignment, Submission, AiQuestion, AttendanceRecord, Notification, Announcement, StudyTask } from '../src/models/index.js';

export async function createDemoData({ password, rounds = 12 }) {
  const passwordHash = await bcrypt.hash(password, rounds); // same demo password for all accounts

  const [classA, classB] = await ClassGroup.create([
    { name: 'Demo BSc CS – Sem 3 A', academicYear: '2026-27' },
    { name: 'Demo BSc CS – Sem 3 B', academicYear: '2026-27' },
  ]);

  const [maths, physics] = await Subject.create([
    { code: 'MATH201', name: 'Mathematics', topics: [{ name: 'Limits' }, { name: 'Derivatives' }, { name: 'Integrals' }, { name: 'Matrices' }] },
    { code: 'PHY201', name: 'Physics', topics: [{ name: 'Kinematics' }, { name: 'Laws of Motion' }, { name: 'Optics' }, { name: 'Electrostatics' }] },
  ]);

  const person = (name, email, role, extra = {}) => ({ name, email, role, passwordHash, isDemo: true, ...extra });
  const users = await User.create([
    person('Asha Rao (demo)', 'teacher.maths@demo.local', 'teacher'),
    person('Vikram Nair (demo)', 'teacher.physics@demo.local', 'teacher'),
    person('Aarav Demo', 'student1@demo.local', 'student', { rollNumber: 'A01' }),
    person('Diya Demo', 'student2@demo.local', 'student', { rollNumber: 'A02' }),
    person('Kabir Demo', 'student3@demo.local', 'student', { rollNumber: 'A03' }),
    person('Meera Demo', 'student4@demo.local', 'student', { rollNumber: 'B01' }),
    person('Rohan Demo', 'student5@demo.local', 'student', { rollNumber: 'B02' }),
    person('Sara Demo', 'student6@demo.local', 'student', { rollNumber: 'B03' }),
    person('Disabled Demo', 'disabled@demo.local', 'student', { rollNumber: 'B04', status: 'disabled' }),
    person('Admin Demo', 'admin@demo.local', 'admin'),
  ]);
  const [mathsTeacher, physicsTeacher, s1, s2, s3, s4, s5, s6, disabled] = users;

  await Enrollment.create([
    { student: s1._id, class: classA._id },
    { student: s2._id, class: classA._id },
    { student: s3._id, class: classA._id },
    { student: s4._id, class: classB._id },
    { student: s5._id, class: classB._id },
    { student: s6._id, class: classB._id },
    { student: disabled._id, class: classB._id },
  ]);

  // Maths teacher: both classes. Physics teacher: Class A ONLY (useful for permission tests).
  await TeachingAssignment.create([
    { teacher: mathsTeacher._id, class: classA._id, subject: maths._id },
    { teacher: mathsTeacher._id, class: classB._id, subject: maths._id },
    { teacher: physicsTeacher._id, class: classA._id, subject: physics._id },
  ]);

  const data = { classA, classB, maths, physics, mathsTeacher, physicsTeacher, s1, s2, s3, s4, s5, s6, disabled };
  data.assessments = await createDemoMarks(data);
  data.assignments = await createDemoAssignments(data);
  data.attendance = await createDemoAttendance(data);
  return data;
}

// Fake marks, designed so the demo shows every category:
// Aarav = strong, Diya = needs improvement, Kabir = needs support in Derivatives (and was absent once).
// Physics has only ONE quiz, so its topics show "Not enough data yet" (we never label from one test).
async function createDemoMarks({ classA, classB, maths, physics, mathsTeacher, physicsTeacher, s1, s2, s3, s4, s5, s6 }) {
  const topic = (subject, name) => subject.topics.find((t) => t.name === name);

  async function assessment(title, type, date, cls, subject, teacher, topicSpec, marksByStudent) {
    const topics = topicSpec.map(([name, maxMarks]) => ({ topic: topic(subject, name)._id, name, maxMarks }));
    const totalMax = topics.reduce((s, t) => s + t.maxMarks, 0);
    const a = await Assessment.create({ title, type, date: new Date(`${date}T00:00:00Z`), class: cls._id, subject: subject._id, createdBy: teacher._id, topics, totalMax });
    for (const [student, marks] of marksByStudent) {
      const absent = marks === 'absent';
      const topicScores = absent ? [] : topics.map((t, i) => ({ topic: t.topic, obtained: marks[i] }));
      const total = topicScores.reduce((s, x) => s + x.obtained, 0);
      await AssessmentResult.create({
        assessment: a._id, student: student._id, class: cls._id, subject: subject._id, absent, topicScores, total,
        percentage: absent ? 0 : Math.round((total / totalMax) * 1000) / 10, updatedBy: teacher._id,
      });
    }
    return a;
  }

  const mathsUT1 = await assessment('Unit Test 1', 'unit_test', '2026-08-10', classA, maths, mathsTeacher,
    [['Limits', 10], ['Derivatives', 10]], [[s1, [9, 8]], [s2, [7, 6]], [s3, [6, 3]]]);
  const mathsUT2 = await assessment('Unit Test 2', 'unit_test', '2026-09-14', classA, maths, mathsTeacher,
    [['Derivatives', 10], ['Integrals', 10], ['Matrices', 10]], [[s1, [9, 8, 9]], [s2, [6, 7, 6]], [s3, [4, 5, 6]]]);
  const mathsMid = await assessment('Midterm', 'midterm', '2026-10-12', classA, maths, mathsTeacher,
    [['Limits', 10], ['Integrals', 10], ['Matrices', 10]], [[s1, [9, 8, 10]], [s2, [6, 6, 7]], [s3, 'absent']]);
  const physicsQuiz = await assessment('Quiz 1', 'quiz', '2026-09-05', classA, physics, physicsTeacher,
    [['Kinematics', 10], ['Laws of Motion', 10]], [[s1, [8, 9]], [s2, [5, 6]], [s3, [7, 4]]]);
  const mathsB = await assessment('Unit Test 1 (B)', 'unit_test', '2026-08-11', classB, maths, mathsTeacher,
    [['Limits', 10], ['Derivatives', 10]], [[s4, [8, 7]], [s5, [5, 4]], [s6, [9, 9]]]);

  return { mathsUT1, mathsUT2, mathsMid, physicsQuiz, mathsB };
}

// Fake assignments. Dates are relative to TODAY so there are always upcoming deadlines in the demo.
async function createDemoAssignments({ classA, maths, physics, mathsTeacher, physicsTeacher, s1, s2 }) {
  const day = 24 * 60 * 60 * 1000;
  const at = (days) => new Date(Date.now() + days * day);
  const base = (teacher, cls, subject) => ({ createdBy: teacher._id, class: cls._id, subject: subject._id });

  const derivatives = await Assignment.create({
    ...base(mathsTeacher, classA, maths), title: 'Derivatives practice set', status: 'published', publishedAt: at(-3), dueAt: at(5),
    instructions: 'Solve questions 1–10 from the worksheet shared in class. Show your working.',
  });
  const limits = await Assignment.create({
    ...base(mathsTeacher, classA, maths), title: 'Limits worksheet', status: 'closed', publishedAt: at(-20), dueAt: at(-10), closedAt: at(-8),
    instructions: 'Complete the limits worksheet (questions 1–8).',
  });
  const integralsDraft = await Assignment.create({
    ...base(mathsTeacher, classA, maths), title: 'Integrals mini project', status: 'draft', dueAt: at(14),
    instructions: 'Draft: not visible to students yet.',
  });
  const labReport = await Assignment.create({
    ...base(physicsTeacher, classA, physics), title: 'Lab report: Kinematics', status: 'published', publishedAt: at(-2), dueAt: at(9),
    instructions: 'Write up the trolley experiment: aim, method, results table, graph, conclusion.',
  });

  // Limits: Aarav on time, Diya late, Kabir missed. Lab report: Aarav already submitted.
  await Submission.create({ assignment: limits._id, student: s1._id, note: 'Done, all 8 questions.', submittedAt: at(-12) });
  await Submission.create({ assignment: limits._id, student: s2._id, note: 'Sorry, submitting late.', submittedAt: at(-9) });
  await Submission.create({ assignment: labReport._id, student: s1._id, link: 'https://example.com/demo-lab-report', submittedAt: at(-1) });

  return { derivatives, limits, integralsDraft, labReport };
}

// Fake attendance (fixed past days). Kabir (s3) has low Maths attendance (2 of 4 = 50%) so at-risk alerts have an example.
async function createDemoAttendance({ classA, classB, maths, physics, mathsTeacher, physicsTeacher, s1, s2, s3, s4, s5, s6, disabled }) {
  const day = (d) => new Date(`${d}T00:00:00Z`);
  const reg = (cls, subject, teacher, date, statuses) => ({ class: cls._id, subject: subject._id, teacher: teacher._id, date: day(date), entries: statuses.map(([st, status]) => ({ student: st._id, status })) });
  return AttendanceRecord.insertMany([
    reg(classA, maths, mathsTeacher, '2026-10-05', [[s1, 'present'], [s2, 'present'], [s3, 'absent']]),
    reg(classA, maths, mathsTeacher, '2026-10-06', [[s1, 'present'], [s2, 'late'], [s3, 'present']]),
    reg(classA, maths, mathsTeacher, '2026-10-07', [[s1, 'present'], [s2, 'present'], [s3, 'absent']]),
    reg(classA, maths, mathsTeacher, '2026-10-08', [[s1, 'present'], [s2, 'present'], [s3, 'present']]),
    reg(classA, physics, physicsTeacher, '2026-10-05', [[s1, 'present'], [s2, 'present'], [s3, 'present']]),
    reg(classA, physics, physicsTeacher, '2026-10-07', [[s1, 'present'], [s2, 'absent'], [s3, 'present']]),
    reg(classA, physics, physicsTeacher, '2026-10-09', [[s1, 'present'], [s2, 'present'], [s3, 'present']]),
    reg(classB, maths, mathsTeacher, '2026-10-05', [[s4, 'present'], [s5, 'absent'], [s6, 'present'], [disabled, 'absent']]),
    reg(classB, maths, mathsTeacher, '2026-10-06', [[s4, 'present'], [s5, 'present'], [s6, 'present'], [disabled, 'absent']]),
    reg(classB, maths, mathsTeacher, '2026-10-07', [[s4, 'late'], [s5, 'present'], [s6, 'present'], [disabled, 'absent']]),
  ]);
}

export const DEMO_COLLECTIONS = [Counter, User, ClassGroup, Subject, Enrollment, TeachingAssignment, Assessment, AssessmentResult, AuditLog, Assignment, Submission, AiQuestion, AttendanceRecord, Notification, Announcement, StudyTask];
