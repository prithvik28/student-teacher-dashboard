import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User, ClassGroup, Enrollment } from '../models/index.js';
import { audit } from '../services/auditService.js';
import { generateInitialPassword } from '../services/passwordService.js';
import { allocateStudentId, studentEmail, formatStudentId } from '../services/accountIdentity.js';
import { httpError } from '../utils/httpError.js';
import { env } from '../config/env.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// What the admin page shows for one student (never the password hash).
function studentRow(user, cls) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    studentId: user.studentId ? formatStudentId(user.studentId) : '',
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

// POST /api/admin/students { name, rollNumber, classId }
// The SERVER assigns the next school-wide student ID and builds the login ID from it
// (e.g. rahulsharma256@bmspc.ac.in). The random initial password is shown to the admin ONCE.
// The student may keep it, or change it later from Settings (no forced change).
export async function createStudent(req, res) {
  const { name, rollNumber, classId } = req.valid.body;

  const cls = await ClassGroup.findById(classId);
  if (!cls) throw httpError(400, 'Some information is missing or invalid.', { classId: 'Choose a section.' });
  if (await User.exists({ role: 'student', rollNumber })) throw httpError(409, 'Some information is missing or invalid.', { rollNumber: 'This roll number is already used.' });
  let loginBaseOk = true;
  try { studentEmail(name, 1); } catch { loginBaseOk = false; }
  if (!loginBaseOk) throw httpError(400, 'Some information is missing or invalid.', { name: 'Enter a name with letters (used for the login ID).' });

  const tempPassword = generateInitialPassword();
  const passwordHash = await bcrypt.hash(tempPassword, env.bcryptRounds);
  let user;
  for (let attempt = 0; !user; attempt++) {
    const studentId = await allocateStudentId(); // atomic; a used number is never handed out again
    try {
      user = await User.create({ name, email: studentEmail(name, studentId), studentId, rollNumber, role: 'student', passwordHash, mustChangePassword: false });
    } catch (err) {
      // Very unlikely (e.g. a login ID already taken by hand): skip that number and try the next one.
      if (err?.code !== 11000 || attempt >= 4) throw err;
    }
  }
  const email = user.email;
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
// Sets a new random password (shown to the admin once) and signs the student out everywhere.
// The student may keep it or change it later from Settings.
export async function resetStudentPassword(req, res) {
  const user = await findStudent(req.valid.params.id);
  const tempPassword = generateInitialPassword();
  user.passwordHash = await bcrypt.hash(tempPassword, env.bcryptRounds);
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date();
  await user.save();
  await audit(req.user.id, 'admin.password_reset', 'User', user._id, undefined, { mustChangePassword: false }); // never log the password
  const enr = await Enrollment.findOne({ student: user._id }).populate('class', 'name').lean();
  res.json({ success: true, data: { student: studentRow(user, enr?.class), tempPassword } });
}
