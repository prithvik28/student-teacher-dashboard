import mongoose from 'mongoose';
import { AttendanceRecord } from '../models/index.js';
import { attendanceConfig } from '../config/analytics.js';
import { round1 } from './analyticsService.js';

// Attendance % = (present + late) ÷ (classes marked for that student) × 100. Late counts as attended.

// "YYYY-MM-DD" for today in the institution's time zone (default Asia/Kolkata).
export function todayString(now = new Date(), timeZone = attendanceConfig.timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

// "2026-10-05" -> Date at midnight UTC, or null if it is not a real calendar day (e.g. 2026-02-30).
export function parseDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return null;
  return d;
}

export const dayString = (date) => new Date(date).toISOString().slice(0, 10);

// Pure: count statuses. records: [{ entries: [{ student, status }] }]. Returns Map(studentId -> counts).
export function tally(records, onlyStudent) {
  const byStudent = new Map();
  for (const r of records) {
    for (const e of r.entries) {
      const id = String(e.student);
      if (onlyStudent && id !== String(onlyStudent)) continue;
      if (!byStudent.has(id)) byStudent.set(id, { sessions: 0, present: 0, late: 0, absent: 0 });
      const c = byStudent.get(id);
      c.sessions += 1;
      c[e.status] += 1;
    }
  }
  for (const c of byStudent.values()) c.percentage = c.sessions ? round1(((c.present + c.late) / c.sessions) * 100) : null;
  return byStudent;
}

const empty = () => ({ sessions: 0, present: 0, late: 0, absent: 0, percentage: null });

// Per-student attendance in one class + subject. Callers MUST check permission first.
export async function classSubjectAttendance(classId, subjectId) {
  const records = await AttendanceRecord.find({ class: classId, subject: subjectId }).select('entries date').lean();
  return { sessions: records.length, byStudent: tally(records), lastDate: records.length ? dayString(records.reduce((a, r) => (r.date > a ? r.date : a), records[0].date)) : null };
}

// One student's attendance per subject (optionally only some subjects), plus overall.
// Returns { subjects: Map(subjectId -> counts), overall: counts }.
export async function studentAttendance(studentId, subjectIds) {
  const filter = { 'entries.student': studentId };
  if (subjectIds) filter.subject = mongoose.trusted({ $in: subjectIds });
  const records = await AttendanceRecord.find(filter).select('subject entries').lean();
  const bySubject = new Map();
  for (const r of records) {
    const key = String(r.subject);
    if (!bySubject.has(key)) bySubject.set(key, []);
    bySubject.get(key).push(r);
  }
  const subjects = new Map([...bySubject].map(([k, rs]) => [k, tally(rs, studentId).get(String(studentId)) || empty()]));
  const overall = tally(records, studentId).get(String(studentId)) || empty();
  return { subjects, overall };
}

// One student's date-wise attendance: one row per register they appear in, newest first.
// Reads the same AttendanceRecord documents as studentAttendance (nothing is copied or created),
// so the rows always add up to the per-subject counts. Filters: subjectIds (scope), subjectId, from/to (Dates, to exclusive).
export async function studentAttendanceHistory(studentId, { subjectIds, subjectId, from, to } = {}) {
  const filter = { 'entries.student': studentId };
  if (subjectIds) filter.subject = mongoose.trusted({ $in: subjectIds });
  if (subjectId) filter.subject = subjectIds && !subjectIds.some((id) => String(id) === String(subjectId)) ? mongoose.trusted({ $in: [] }) : subjectId;
  if (from || to) filter.date = mongoose.trusted({ ...(from && { $gte: from }), ...(to && { $lt: to }) });
  const records = await AttendanceRecord.find(filter).select('subject date entries').sort({ date: -1, _id: -1 }).lean();
  const sid = String(studentId);
  return records.flatMap((r) => {
    const entry = r.entries.find((e) => String(e.student) === sid); // only this student's entry, never classmates'
    return entry ? [{ id: String(r._id), date: dayString(r.date), subjectId: String(r.subject), status: entry.status }] : [];
  });
}

export { empty as emptyAttendance };
