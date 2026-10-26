// Builds the FAKE demo dataset. Used by the seed script and by the automated tests.
// Every name and email here is invented. *.demo.local addresses cannot receive mail.
import bcrypt from 'bcryptjs';
import { User, ClassGroup, Subject, Enrollment, TeachingAssignment } from '../src/models/index.js';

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

  return { classA, classB, maths, physics, mathsTeacher, physicsTeacher, s1, s2, s3, s4, s5, s6, disabled };
}

export const DEMO_COLLECTIONS = [User, ClassGroup, Subject, Enrollment, TeachingAssignment];
