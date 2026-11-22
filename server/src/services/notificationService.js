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

// Deadline reminders are created when the student opens the app: one per assignment due in the next 48 hours
// that they have not submitted yet. The key makes sure each reminder is only made once.
export async function ensureDeadlineReminders(studentId, now = new Date()) {
  const classIds = (await Enrollment.find({ student: studentId }).select('class').lean()).map((e) => e.class);
  if (!classIds.length) return;
  const soon = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const due = await Assignment.find({
    class: mongoose.trusted({ $in: classIds }),
    status: 'published',
    dueAt: mongoose.trusted({ $gt: now, $lte: soon }),
  }).populate('subject', 'name').lean();
  const visible = due.filter((a) => !a.targetStudents?.length || a.targetStudents.map(String).includes(String(studentId)));
  if (!visible.length) return;
  const submitted = new Set((await Submission.find({ student: studentId, assignment: mongoose.trusted({ $in: visible.map((a) => a._id) }) }).select('assignment').lean()).map((s) => String(s.assignment)));
  for (const a of visible) {
    if (submitted.has(String(a._id))) continue;
    await notifyUsers([studentId], {
      type: 'deadline',
      title: `Due soon: ${a.title}`,
      body: `${a.subject?.name || 'Assignment'} is due ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(a.dueAt)} IST.`,
      link: `/student/assignments/${a._id}`,
      key: `deadline:${a._id}`,
    });
  }
}
