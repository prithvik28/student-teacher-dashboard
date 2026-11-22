import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User, ClassGroup, Enrollment } from '../models/index.js';
import { audit } from '../services/auditService.js';
import { generateTempPassword } from '../services/passwordService.js';
import { httpError } from '../utils/httpError.js';
import { env } from '../config/env.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// What the admin page shows for one student (never the password hash).
function studentRow(user, cls) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    rollNumber: user.rollNumber || '',
    status: user.status,
    mustChangePassword: Boolean(user.mustChangePassword),
    classId: cls ? String(cls._id) : null,
    className: cls ? cls.name : '—',
  };
}

async function findStudent(id) {
  const user = await User.findOne({ _id: id, role: 'student' });
  if (!user) throw httpError(404, 'Student not found.');
  return user;
}

// GET /api/admin/classes -> every section with how many students it has
export async function listClasses(req, res) {
  const classes = await ClassGroup.find().sort({ name: 1 }).lean();
  const counts = await Enrollment.aggregate([{ $group: { _id: '$class', n: { $sum: 1 } } }]);
  const countOf = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json({ success: true, data: { classes: classes.map((c) => ({ id: String(c._id), name: c.name, academicYear: c.academicYear, students: countOf[String(c._id)] || 0 })) } });
}

// GET /api/admin/students?classId=&status=&q=
export async function listStudents(req, res) {
  const { classId, status, q } = req.valid.query;
  const filter = { role: 'student' };
  if (status) filter.status = status;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = mongoose.trusted([{ name: rx }, { email: rx }, { rollNumber: rx }]); // our own regex (input escaped), so it is safe
  }
  if (classId) {
    const ids = await Enrollment.find({ class: classId }).distinct('student');
    filter._id = mongoose.trusted({ $in: ids });
  }

  const users = await User.find(filter).sort({ rollNumber: 1, name: 1 }).limit(500).lean();
  const enrollments = await Enrollment.find({ student: mongoose.trusted({ $in: users.map((u) => u._id) }) }).populate('class', 'name').lean();
  const classOf = Object.fromEntries(enrollments.map((e) => [String(e.student), e.class]));
  res.json({ success: true, data: { students: users.map((u) => studentRow(u, classOf[String(u._id)])) } });
}

// POST /api/admin/students { name, email, rollNumber, classId }
// Creates the account with a one-time password. The admin sees it ONCE and gives it to the student,
// who must choose their own password at first sign-in.
export async function createStudent(req, res) {
  const { name, email, rollNumber, classId } = req.valid.body;

  const cls = await ClassGroup.findById(classId);
  if (!cls) throw httpError(400, 'Some information is missing or invalid.', { classId: 'Choose a section.' });
  if (await User.exists({ email })) throw httpError(409, 'Some information is missing or invalid.', { email: 'An account with this email already exists.' });
  if (await User.exists({ role: 'student', rollNumber })) throw httpError(409, 'Some information is missing or invalid.', { rollNumber: 'This roll number is already used.' });

  const tempPassword = generateTempPassword();
  const user = await User.create({
    name, email, rollNumber, role: 'student',
    passwordHash: await bcrypt.hash(tempPassword, env.bcryptRounds),
    mustChangePassword: true,
  });
  try {
    await Enrollment.create({ student: user._id, class: cls._id });
  } catch (err) {
    await User.deleteOne({ _id: user._id }); // don't leave a student with no section behind
    throw err;
  }
  await audit(req.user.id, 'admin.student_create', 'User', user._id, undefined, { name, email, rollNumber, classId });

  res.status(201).json({ success: true, data: { student: studentRow(user, cls), tempPassword } });
}

// PATCH /api/admin/students/:id/status { status: 'active' | 'disabled' }
// Disabling is reversible and keeps all marks and attendance. A disabled student can't sign in,
// and any session they already have stops working on their next click.
export async function setStudentStatus(req, res) {
  const user = await findStudent(req.valid.params.id);
  const before = user.status;
  user.status = req.valid.body.status;
  await user.save();
  if (before !== user.status) await audit(req.user.id, `admin.student_${user.status === 'disabled' ? 'disable' : 'enable'}`, 'User', user._id, { status: before }, { status: user.status });
  const enr = await Enrollment.findOne({ student: user._id }).populate('class', 'name').lean();
  res.json({ success: true, data: { student: studentRow(user, enr?.class) } });
}

// POST /api/admin/students/:id/reset-password
// Sets a new one-time password, forces a change at next sign-in, and signs the student out everywhere.
export async function resetStudentPassword(req, res) {
  const user = await findStudent(req.valid.params.id);
  const tempPassword = generateTempPassword();
  user.passwordHash = await bcrypt.hash(tempPassword, env.bcryptRounds);
  user.mustChangePassword = true;
  user.passwordChangedAt = new Date();
  await user.save();
  await audit(req.user.id, 'admin.password_reset', 'User', user._id, undefined, { mustChangePassword: true }); // never log the password
  const enr = await Enrollment.findOne({ student: user._id }).populate('class', 'name').lean();
  res.json({ success: true, data: { student: studentRow(user, enr?.class), tempPassword } });
}
