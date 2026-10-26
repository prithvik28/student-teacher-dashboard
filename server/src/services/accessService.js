import mongoose from 'mongoose';
import { Enrollment, TeachingAssignment } from '../models/index.js';

// All "who may see what" rules live here, so every route uses the SAME rules.

// Class ids a teacher teaches (in any subject).
export async function getTeacherClassIds(teacherId) {
  const ids = await TeachingAssignment.distinct('class', { teacher: teacherId });
  return ids.map(String);
}

export async function teacherTeachesClass(teacherId, classId) {
  const found = await TeachingAssignment.exists({ teacher: teacherId, class: classId });
  return Boolean(found);
}

// May this signed-in user see this student's record?
// - a student: only themselves
// - a teacher: only students enrolled in a class they teach
export async function canAccessStudent(user, studentId) {
  if (user.role === 'student') return user.id === String(studentId);
  if (user.role === 'teacher') {
    const classIds = await getTeacherClassIds(user.id);
    if (classIds.length === 0) return false;
    // sanitizeFilter (in db.js) blocks $-operators by default to stop injection.
    // mongoose.trusted() marks THIS operator as written by us, not by a user.
    const found = await Enrollment.exists({ student: studentId, class: mongoose.trusted({ $in: classIds }) });
    return Boolean(found);
  }
  return false;
}

// Teachers are scoped by class AND subject: the physics teacher of Class A may not touch Class A maths marks.
export async function teacherTeachesClassSubject(teacherId, classId, subjectId) {
  const found = await TeachingAssignment.exists({ teacher: teacherId, class: classId, subject: subjectId });
  return Boolean(found);
}
