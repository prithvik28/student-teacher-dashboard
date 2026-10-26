import { User, Enrollment } from '../models/index.js';
import { canAccessStudent } from '../services/accessService.js';
import { httpError } from '../utils/httpError.js';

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
