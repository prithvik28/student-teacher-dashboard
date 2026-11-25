// Login IDs for students and teachers (BMS PUBLIC SCHOOL).
//   Student: firstname + lastname + student ID (3+ digits) @bmspc.ac.in, e.g. rahulsharma001@bmspc.ac.in
//   Teacher: firstname + lastname @bmspc.ac.in, with 2, 3 ... added only when the name is already taken.
// These are LOGIN IDENTIFIERS ONLY. The school has not confirmed ownership of bmspc.ac.in,
// so nothing is ever emailed to them and no mailbox should be assumed to exist.
import mongoose from 'mongoose';
import { Counter, User } from '../models/index.js';

export const LOGIN_DOMAIN = 'bmspc.ac.in';
const STUDENT_COUNTER = 'studentId';

// "Ánanya  D'Souza (demo)" -> { first: 'ananya', last: 'dsouza' }
// Accents are removed, then everything except a-z is dropped. Words in brackets are ignored.
export function nameParts(fullName) {
  const words = String(fullName || '')
    .replace(/\([^)]*\)/g, ' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z]/g, ''))
    .filter(Boolean);
  if (words.length === 0) return null;
  return { first: words[0], last: words.length > 1 ? words[words.length - 1] : '' };
}

export function loginNameBase(fullName) {
  const p = nameParts(fullName);
  if (!p) throw new Error('The name has no letters that can be used in a login ID.');
  return `${p.first}${p.last}`.slice(0, 60);
}

export const formatStudentId = (n) => String(n).padStart(3, '0'); // 1 -> "001", 1234 -> "1234"

export function studentEmail(fullName, studentId) {
  if (!Number.isInteger(studentId) || studentId < 1) throw new Error('Invalid student ID.');
  return `${loginNameBase(fullName)}${formatStudentId(studentId)}@${LOGIN_DOMAIN}`;
}

// Teacher login: base@domain, else base2@, base3@ ... the first one not used by ANY account.
export function teacherEmailCandidate(fullName, n = 1) {
  return `${loginNameBase(fullName)}${n > 1 ? n : ''}@${LOGIN_DOMAIN}`;
}

export async function nextFreeTeacherEmail(fullName) {
  for (let n = 1; n < 1000; n++) {
    const email = teacherEmailCandidate(fullName, n);
    if (!(await User.exists({ email }))) return email;
  }
  throw new Error('Could not find a free teacher login ID.');
}

// Hands out the next school-wide student ID. Atomic, so simultaneous requests get different numbers.
// The first time, the counter starts from the highest studentId already stored (never below it).
export async function allocateStudentId() {
  const exists = await Counter.exists({ _id: STUDENT_COUNTER });
  if (!exists) {
    const top = await User.findOne({ studentId: mongoose.trusted({ $type: 'number' }) }).sort({ studentId: -1 }).select('studentId').lean();
    try {
      await Counter.create({ _id: STUDENT_COUNTER, seq: top?.studentId || 0 });
    } catch (err) {
      if (err?.code !== 11000) throw err; // another request created it first: fine
    }
  }
  const c = await Counter.findOneAndUpdate({ _id: STUDENT_COUNTER }, { $inc: { seq: 1 } }, { returnDocument: 'after' });
  return c.seq;
}

// Moves the counter up to at least `value` (used after the one-time migration). Never moves it down.
export async function raiseStudentCounter(value, session) {
  await Counter.updateOne({ _id: STUDENT_COUNTER }, { $max: { seq: value } }, { upsert: true, session });
}
