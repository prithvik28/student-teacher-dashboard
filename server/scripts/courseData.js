// Builds the FAKE "course presentation" dataset used by `npm run seed`.
//   5 subjects, 10 teachers (one subject each), 6 sections (A–F) with 40–45 students each.
// Every name, email and mark here is INVENTED. *.demo.local addresses cannot receive mail.
// (The small dataset in demoData.js is still used by the automated tests.)
import bcrypt from 'bcryptjs';
import { studentEmail, teacherEmailCandidate } from '../src/services/accountIdentity.js';
import { Counter, User, ClassGroup, Subject, Enrollment, TeachingAssignment, Assessment, AssessmentResult, Assignment, Submission, AttendanceRecord } from '../src/models/index.js';

// ---- The arrangement (edit here to change it) --------------------------------------------
export const SUBJECTS = [
  { key: 's1', code: 'MAT201', name: 'Maths', topics: ['Calculus', 'Matrices', 'Probability', 'Differential Equations'] },
  { key: 's2', code: 'PHY201', name: 'Physics', topics: ['Mechanics', 'Optics', 'Electrostatics', 'Modern Physics'] },
  { key: 's3', code: 'CHE201', name: 'Chemistry', topics: ['Atomic Structure', 'Chemical Bonding', 'Thermodynamics', 'Organic Basics'] },
  { key: 's4', code: 'ENG201', name: 'English', topics: ['Grammar', 'Comprehension', 'Essay Writing', 'Communication'] },
  { key: 's5', code: 'CSL201', name: 'Computer Lab', topics: ['HTML & CSS', 'JavaScript', 'Node & Express', 'MongoDB'] },
];

// t1..t10, each teaches ONE subject.
export const TEACHERS = [
  { key: 't1', name: 'Ananya Iyer', email: 'ananya.iyer@demo.local', subject: 's1' },
  { key: 't2', name: 'Rahul Menon', email: 'rahul.menon@demo.local', subject: 's2' },
  { key: 't3', name: 'Priya Kulkarni', email: 'priya.kulkarni@demo.local', subject: 's3' },
  { key: 't4', name: 'Arjun Reddy', email: 'arjun.reddy@demo.local', subject: 's4' },
  { key: 't5', name: 'Sneha Patil', email: 'sneha.patil@demo.local', subject: 's5' },
  { key: 't6', name: 'Karthik Rao', email: 'karthik.rao@demo.local', subject: 's1' },
  { key: 't7', name: 'Divya Sharma', email: 'divya.sharma@demo.local', subject: 's2' },
  { key: 't8', name: 'Naveen Gowda', email: 'naveen.gowda@demo.local', subject: 's3' },
  { key: 't9', name: 'Lakshmi Nair', email: 'lakshmi.nair@demo.local', subject: 's4' },
  { key: 't10', name: 'Farhan Khan', email: 'farhan.khan@demo.local', subject: 's5' },
];

// Section -> its teachers (one per subject) and how many students it has.
export const SECTIONS = [
  { key: 'A', students: 42, teachers: ['t1', 't7', 't3', 't9', 't5'] },
  { key: 'B', students: 45, teachers: ['t6', 't2', 't8', 't4', 't10'] },
  { key: 'C', students: 40, teachers: ['t1', 't2', 't3', 't9', 't10'] },
  { key: 'D', students: 44, teachers: ['t6', 't7', 't8', 't4', 't5'] },
  { key: 'E', students: 41, teachers: ['t1', 't2', 't8', 't9', 't10'] },
  { key: 'F', students: 43, teachers: ['t6', 't7', 't3', 't4', 't5'] },
];

const FIRST = ['Aarav', 'Aditi', 'Akash', 'Ananya', 'Anika', 'Arjun', 'Bhavya', 'Chetan', 'Deepa', 'Dev', 'Diya', 'Esha',
  'Gaurav', 'Harini', 'Ishaan', 'Ishita', 'Jai', 'Kavya', 'Kiran', 'Lavanya', 'Manav', 'Meera', 'Mihir', 'Nandini', 'Neha',
  'Nikhil', 'Pooja', 'Pranav', 'Rhea', 'Rohan', 'Saanvi', 'Sahil', 'Sanjana', 'Shreya', 'Siddharth', 'Sneha', 'Tanvi',
  'Tarun', 'Uday', 'Varun', 'Vidya', 'Vihaan', 'Yash', 'Zara', 'Riya', 'Aditya', 'Keerthana', 'Suhas', 'Tejas', 'Nisha'];
const LAST = ['Acharya', 'Bhat', 'Chandra', 'Das', 'Desai', 'Gowda', 'Hegde', 'Iyer', 'Jain', 'Joshi', 'Kamath', 'Kapoor',
  'Kumar', 'Menon', 'Mishra', 'Murthy', 'Naidu', 'Nair', 'Pai', 'Patel', 'Pillai', 'Prasad', 'Rao', 'Reddy', 'Shah',
  'Shetty', 'Singh', 'Srinivas', 'Varma', 'Verma'];

// Attendance: this many past class days (weekdays) per section × subject, one register document per class session.
export const ATTENDANCE_DAYS = 30;
// Students per section given LOW attendance (under 75%) so the at-risk alerts have examples.
export const LOW_ATTENDANCE_PER_SECTION = 2;

// Small seeded random generator, so every seed run produces the SAME fake data.
function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// ------------------------------------------------------------------------------------------

export async function createCourseData({ password, rounds = 12 }) {
  const rand = rng(2026);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const passwordHash = await bcrypt.hash(password, rounds); // one shared password for now (individual passwords come later)
  const day = 24 * 60 * 60 * 1000;
  const at = (days) => new Date(Date.now() + days * day);

  // Subjects
  const subjectDocs = await Subject.insertMany(SUBJECTS.map((s) => ({ code: s.code, name: s.name, topics: s.topics.map((name) => ({ name })) })));
  const subjectByKey = Object.fromEntries(SUBJECTS.map((s, i) => [s.key, subjectDocs[i]]));

  // Sections
  const sectionDocs = await ClassGroup.insertMany(SECTIONS.map((s) => ({ name: `2nd Year – Section ${s.key}`, academicYear: '2026-27' })));
  const sectionByKey = Object.fromEntries(SECTIONS.map((s, i) => [s.key, sectionDocs[i]]));

  // Teachers
  // One admin account (same demo password) for the admin page.
  await User.create({ name: 'Admin (demo)', email: 'admin@demo.local', role: 'admin', passwordHash, isDemo: true });

  const teacherDocs = await User.insertMany(TEACHERS.map((t) => ({ name: t.name, email: teacherEmailCandidate(t.name), role: 'teacher', passwordHash, isDemo: true })));
  const teacherByKey = Object.fromEntries(TEACHERS.map((t, i) => [t.key, teacherDocs[i]]));

  // Check the arrangement: each section must have exactly one teacher per subject.
  for (const sec of SECTIONS) {
    const subjects = sec.teachers.map((tk) => TEACHERS.find((t) => t.key === tk).subject);
    if (new Set(subjects).size !== SUBJECTS.length) throw new Error(`Section ${sec.key} does not have exactly one teacher per subject.`);
  }

  // Students (unique fake names) + enrollments
  const usedNames = new Set();
  const studentRows = [];
  for (const sec of SECTIONS) {
    for (let n = 1; n <= sec.students; n++) {
      let name;
      do name = `${pick(FIRST)} ${pick(LAST)}`; while (usedNames.has(name));
      usedNames.add(name);
      const roll = `${sec.key}${String(n).padStart(2, '0')}`;
      const studentId = studentRows.length + 1; // school-wide, sections A..F in order, then roll number
      studentRows.push({ sec: sec.key, doc: { name, email: studentEmail(name, studentId), studentId, role: 'student', rollNumber: roll, passwordHash, isDemo: true } });
    }
  }
  const studentDocs = await User.insertMany(studentRows.map((r) => r.doc));
  await Counter.updateOne({ _id: 'studentId' }, { $max: { seq: studentRows.length } }, { upsert: true });
  const studentsBySection = {};
  studentRows.forEach((r, i) => (studentsBySection[r.sec] ||= []).push(studentDocs[i]));
  await Enrollment.insertMany(studentRows.map((r, i) => ({ student: studentDocs[i]._id, class: sectionByKey[r.sec]._id })));

  // Each student gets an overall "ability" so their marks look consistent across tests.
  const ability = new Map(studentDocs.map((s) => [String(s._id), 0.35 + rand() * 0.6]));

  // Teaching assignments, marks and assignments for every section × subject pair
  const teaching = [];
  const results = [];
  const submissions = [];
  let assessmentCount = 0;
  let assignmentCount = 0;
  for (const sec of SECTIONS) {
    const cls = sectionByKey[sec.key];
    const students = studentsBySection[sec.key];
    for (const tk of sec.teachers) {
      const teacher = teacherByKey[tk];
      const subject = subjectByKey[TEACHERS.find((t) => t.key === tk).subject];
      teaching.push({ teacher: teacher._id, class: cls._id, subject: subject._id });
      const [t0, t1, t2, t3] = subject.topics;

      // 3 fake assessments, so every topic appears in at least 2 tests.
      const plan = [
        ['Unit Test 1', 'unit_test', '2026-08-15', [t0, t1]],
        ['Unit Test 2', 'unit_test', '2026-09-15', [t1, t2, t3]],
        ['Midterm', 'midterm', '2026-10-15', [t0, t2, t3]],
      ];
      for (const [title, type, date, topicList] of plan) {
        const topics = topicList.map((t) => ({ topic: t._id, name: t.name, maxMarks: 10 }));
        const a = await Assessment.create({ title, type, date: new Date(`${date}T00:00:00Z`), class: cls._id, subject: subject._id, createdBy: teacher._id, topics, totalMax: topics.length * 10 });
        assessmentCount++;
        for (const st of students) {
          const absent = rand() < 0.03;
          const base = ability.get(String(st._id));
          const topicScores = absent ? [] : topics.map((t) => ({ topic: t.topic, obtained: clamp(Math.round((base + (rand() - 0.5) * 0.3) * 10), 0, 10) }));
          const total = topicScores.reduce((s, x) => s + x.obtained, 0);
          results.push({ assessment: a._id, student: st._id, class: cls._id, subject: subject._id, absent, topicScores, total,
            percentage: absent ? 0 : Math.round((total / a.totalMax) * 1000) / 10, updatedBy: teacher._id });
        }
      }

      // 1 closed assignment (with submissions) + 1 published assignment due soon.
      const base = { createdBy: teacher._id, class: cls._id, subject: subject._id };
      const closed = await Assignment.create({ ...base, title: `${subject.name}: ${t0.name} worksheet`, status: 'closed',
        publishedAt: at(-20), dueAt: at(-10), closedAt: at(-8), instructions: `Complete the ${t0.name} worksheet shared in class.` });
      await Assignment.create({ ...base, title: `${subject.name}: ${t2.name} practice`, status: 'published',
        publishedAt: at(-2), dueAt: at(4 + Math.floor(rand() * 7)), instructions: `Solve the ${t2.name} practice questions. Show your working.` });
      assignmentCount += 2;
      for (const st of students) {
        const r = rand();
        if (r < 0.7) submissions.push({ assignment: closed._id, student: st._id, note: 'Submitted.', submittedAt: at(-11 - rand() * 5) });
        else if (r < 0.85) submissions.push({ assignment: closed._id, student: st._id, note: 'Submitting late, sorry.', submittedAt: at(-9 - rand()) });
        // else: missed
      }
    }
  }
  await TeachingAssignment.insertMany(teaching);
  await AssessmentResult.insertMany(results);

  // ---- Milestone 8a: attendance + a second closed assignment ----
  // A SEPARATE seeded generator, so the marks and assignments above stay exactly as they were before.
  const extra = rng(2027);
  const shuffled = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(extra() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // The last ATTENDANCE_DAYS weekdays before today (dates stored as midnight UTC, like assessment dates).
  const classDays = [];
  const today = new Date();
  for (let back = 1; classDays.length < ATTENDANCE_DAYS; back++) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - back));
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) classDays.unshift(d);
  }

  // Each student's usual attendance: most 80–98%, a few per section 55–72%.
  const attendRate = new Map();
  const lowEngagement = new Set();
  for (const sec of SECTIONS) {
    const students = studentsBySection[sec.key];
    const low = new Set(shuffled(students.map((s) => String(s._id))).slice(0, LOW_ATTENDANCE_PER_SECTION));
    for (const st of students) {
      const id = String(st._id);
      if (low.has(id)) lowEngagement.add(id);
      attendRate.set(id, low.has(id) ? 0.55 + extra() * 0.17 : 0.8 + extra() * 0.18);
    }
  }

  const registers = [];
  for (const sec of SECTIONS) {
    const cls = sectionByKey[sec.key];
    const students = studentsBySection[sec.key];
    for (const tk of sec.teachers) {
      const teacher = teacherByKey[tk];
      const subject = subjectByKey[TEACHERS.find((t) => t.key === tk).subject];
      // Exact number of absences per student (so the % really lands in the planned range), on random days.
      const statusByStudent = new Map();
      for (const st of students) {
        const rate = clamp(attendRate.get(String(st._id)) + (extra() - 0.5) * 0.04, 0.5, 1);
        const absences = Math.round((1 - rate) * classDays.length);
        const order = shuffled(classDays.map((_, i) => i));
        const absentDays = new Set(order.slice(0, absences));
        const lateDays = new Set(order.slice(absences, absences + Math.floor(extra() * 3))); // 0–2 late arrivals
        statusByStudent.set(String(st._id), classDays.map((_, i) => (absentDays.has(i) ? 'absent' : lateDays.has(i) ? 'late' : 'present')));
      }
      classDays.forEach((date, i) => {
        registers.push({ class: cls._id, subject: subject._id, teacher: teacher._id, date,
          entries: students.map((st) => ({ student: st._id, status: statusByStudent.get(String(st._id))[i] })) });
      });

      // A second closed assignment. Low-engagement students usually miss it, so some have 2+ missed assignments.
      const [, t1] = subject.topics;
      const revision = await Assignment.create({ createdBy: teacher._id, class: cls._id, subject: subject._id, title: `${subject.name}: ${t1.name} revision sheet`,
        status: 'closed', publishedAt: at(-12), dueAt: at(-5), closedAt: at(-4), instructions: `Complete the ${t1.name} revision sheet.` });
      assignmentCount++;
      for (const st of students) {
        const missChance = lowEngagement.has(String(st._id)) ? 0.85 : 0.08;
        if (extra() >= missChance) submissions.push({ assignment: revision._id, student: st._id, note: 'Revision sheet done.', submittedAt: at(-6 - extra() * 3) });
      }
    }
  }
  await AttendanceRecord.insertMany(registers); // one insertMany: ~900 documents, fast even on Atlas
  await Submission.insertMany(submissions);

  return { subjects: subjectDocs.length, sections: sectionDocs.length, teachers: teacherDocs.length, students: studentDocs.length,
    assessments: assessmentCount, results: results.length, assignments: assignmentCount, submissions: submissions.length,
    attendanceRegisters: registers.length, attendanceDays: classDays.length, lowAttendanceStudents: lowEngagement.size };
}
