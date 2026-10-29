import { User, Enrollment } from '../models/index.js';
import { canAccessStudent } from '../services/accessService.js';
import { httpError } from '../utils/httpError.js';
import { reportCardData, teacherSubjectIdsForStudent } from '../services/studentPerformanceService.js';
import { renderReportCard } from '../services/reportCardPdf.js';

// GET /api/students/:id: a student's profile.
// This is the classic "change the id in the URL" attack target, so the check comes FIRST.
export async function getStudent(req, res) {
  const studentId = req.valid.params.id;

  if (!(await canAccessStudent(req.user, studentId))) {
    // Same answer whether the student exists or not, so nobody can probe for valid ids.
    throw httpError(403, 'You do not have access to this student.');
  }

  const student = await User.findOne({ _id: studentId, role: 'student' });
  if (!student) throw httpError(404, 'Student not found.');

  const enrollments = await Enrollment.find({ student: studentId }).populate('class', 'name academicYear');
  res.json({
    success: true,
    data: {
      student: {
        id: student._id,
        name: student.name,
        email: student.email,
        rollNumber: student.rollNumber,
        classes: enrollments.map((e) => ({ id: e.class._id, name: e.class.name })),
      },
    },
  });
}

// ---- PDF report card (Milestone 8a) ----
// Student: their own report card, all subjects.
// Teacher: only for a student in a class they teach, and only the subject(s) THEY teach that student
// (least privilege: a Maths teacher does not see the student's Physics marks).
async function sendReportCard(res, studentId, options) {
  const data = await reportCardData(studentId, options);
  if (!data) throw httpError(404, 'Student not found.');
  const pdf = await renderReportCard(data);
  const safeRoll = String(data.student.rollNumber).replace(/[^A-Za-z0-9-]/g, '') || 'student';
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="report-card-${safeRoll}.pdf"`,
    'Cache-Control': 'private, no-store',
    'Content-Length': pdf.length,
  });
  res.send(pdf);
}

// GET /api/students/me/report-card.pdf
export async function myReportCard(req, res) {
  await sendReportCard(res, req.user.id);
}

// GET /api/students/:id/report-card.pdf
export async function studentReportCard(req, res) {
  const studentId = req.valid.params.id;
  if (!(await canAccessStudent(req.user, studentId))) throw httpError(403, 'You do not have access to this student.');
  if (req.user.role === 'student') return sendReportCard(res, studentId);
  const subjectIds = await teacherSubjectIdsForStudent(req.user.id, studentId);
  await sendReportCard(res, studentId, { subjectIds, scopeNote: `Prepared by ${req.user.name}: shows only the subject(s) this teacher teaches the student.` });
}
