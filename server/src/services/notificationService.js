import mongoose from 'mongoose';
import { Notification, User, Enrollment, Assignment, Submission } from '../models/index.js';

// Which preference switch controls which kind of notification. Remedial, feedback and system messages always arrive.
const PREF_FOR_TYPE = { assignment: 'notifyAssignments', deadline: 'notifyDeadlines', marks: 'notifyMarks', announcement: 'notifyAnnouncements' };

// Send one notification to many users at once. Respects each user's preferences.
// A "key" prevents duplicates: the same key for the same user is stored only once.
export async function notifyUsers(userIds, { type, title, body = '', link = '', key }) {
  const ids = [...new Set(userIds.map(String))];
  if (!ids.length) return 0;
  const pref = PREF_FOR_TYPE[type];
  let allowed = ids;
  if (pref) {
    const optedOut = await User.find({ _id: mongoose.trusted({ $in: ids }), [`preferences.${pref}`]: false }).select('_id').lean();
    const out = new Set(optedOut.map((u) => String(u._id)));
    allowed = ids.filter((id) => !out.has(id));
  }
  if (!allowed.length) return 0;
  const docs = allowed.map((user) => ({ user, type, title, body, link, ...(key ? { key } : {}) }));
  try {
    const created = await Notification.insertMany(docs, { ordered: false });
    return created.length;
  } catch (err) {
    if (err?.code === 11000 || err?.writeErrors) return err.insertedDocs?.length ?? 0; // duplicates (same key) are skipped on purpose
    throw err;
  }
}

// Students who should see an assignment: the chosen students (remedial work) or the whole class.
export async function assignmentAudience(assignment) {
  if (assignment.targetStudents?.length) return assignment.targetStudents.map(String);
  return (await Enrollment.find({ class: assignment.class?._id || assignment.class }).select('student').lean()).map((e) => String(e.student));
}

// ---- Deadline reminders ----
// One reminder per student per assignment (key "deadline:<assignmentId>"), for published work due in the next
// 48 hours that the student has not submitted. The unique (user, key) index makes duplicates impossible, even when
// the background sweep and a page load run at the same moment.
export const DEADLINE_WINDOW_HOURS = 48;
const istFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

async function remindStudentsFor(assignment, studentIds) {
  if (!studentIds.length) return 0;
  const submitted = new Set((await Submission.find({ assignment: assignment._id, student: mongoose.trusted({ $in: studentIds }) }).select('student').lean()).map((s) => String(s.student)));
  const pending = studentIds.filter((id) => !submitted.has(String(id)));
  return notifyUsers(pending, {
    type: 'deadline',
    title: `Due soon: ${assignment.title}`.slice(0, 140),
    body: `${assignment.subject?.name || 'Assignment'} is due ${istFormat.format(assignment.dueAt)} IST.`,
    link: `/student/assignments/${assignment._id}`,
    key: `deadline:${assignment._id}`,
  });
}

const dueSoonFilter = (now) => ({
  status: 'published',
  dueAt: mongoose.trusted({ $gt: now, $lte: new Date(now.getTime() + DEADLINE_WINDOW_HOURS * 3600 * 1000) }),
});

// Background sweep (runs on a timer in server.js, see jobs/deadlineReminders.js): every published assignment due in
// the next 48 hours, for every student in its audience. Returns how many reminders were created.
export async function sweepDeadlineReminders(now = new Date()) {
  const due = await Assignment.find(dueSoonFilter(now)).populate('subject', 'name').lean();
  let created = 0;
  for (const a of due) created += await remindStudentsFor(a, await assignmentAudience(a));
  return created;
}

// Reminders for ONE assignment (called right after publishing or moving a deadline into the 48-hour window).
export async function remindForAssignment(assignmentId, now = new Date()) {
  const a = await Assignment.findOne({ _id: assignmentId, ...dueSoonFilter(now) }).populate('subject', 'name').lean();
  if (!a) return 0;
  return remindStudentsFor(a, await assignmentAudience(a));
}

// Safety net for one student (called when they load notifications), e.g. if the server was asleep on a free host.
export async function ensureDeadlineReminders(studentId, now = new Date()) {
  const classIds = (await Enrollment.find({ student: studentId }).select('class').lean()).map((e) => e.class);
  if (!classIds.length) return 0;
  const due = await Assignment.find({ class: mongoose.trusted({ $in: classIds }), ...dueSoonFilter(now) }).populate('subject', 'name').lean();
  let created = 0;
  for (const a of due) {
    if (a.targetStudents?.length && !a.targetStudents.map(String).includes(String(studentId))) continue;
    created += await remindStudentsFor(a, [String(studentId)]);
  }
  return created;
}
