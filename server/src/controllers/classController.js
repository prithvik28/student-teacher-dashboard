import { Enrollment } from '../models/index.js';
import { teacherTeachesClass } from '../services/accessService.js';
import { httpError } from '../utils/httpError.js';

// GET /api/classes/:id/students?page=1&limit=50 (teachers only, and only THEIR classes)
export async function listClassStudents(req, res) {
  const classId = req.valid.params.id;
  const { page, limit } = req.valid.query;

  if (!(await teacherTeachesClass(req.user.id, classId))) {
    throw httpError(403, 'You do not have access to this class.');
  }

  const filter = { class: classId };
  const [total, enrollments] = await Promise.all([
    Enrollment.countDocuments(filter),
    Enrollment.find(filter)
      .populate({ path: 'student', select: 'name email rollNumber status' })
      .skip((page - 1) * limit)
      .limit(limit),
  ]);

  const students = enrollments
    .filter((e) => e.student)
    .map((e) => ({
      id: e.student._id,
      name: e.student.name,
      email: e.student.email,
      rollNumber: e.student.rollNumber,
      status: e.student.status,
    }))
    .sort((a, b) => String(a.rollNumber).localeCompare(String(b.rollNumber)));

  res.json({ success: true, data: { students, page, limit, total } });
}
