import { Enrollment, TeachingAssignment, User } from '../models/index.js';

// GET /api/me/classes: the classes the signed-in user belongs to.
export async function myClasses(req, res) {
  if (req.user.role === 'student') {
    const enrollments = await Enrollment.find({ student: req.user.id }).populate('class', 'name academicYear');
    const classes = enrollments.map((e) => ({ id: e.class._id, name: e.class.name, academicYear: e.class.academicYear }));
    return res.json({ success: true, data: { classes } });
  }

  // Teacher: one row per class + subject they teach, plus how many students are in that class.
  const assignments = await TeachingAssignment.find({ teacher: req.user.id })
    .populate('class', 'name academicYear')
    .populate('subject', 'code name topics');

  const classIds = [...new Set(assignments.map((a) => String(a.class._id)))];
  const counts = await Enrollment.aggregate([
    { $match: { class: { $in: assignments.map((a) => a.class._id) } } },
    { $group: { _id: '$class', count: { $sum: 1 } } },
  ]);
  const countByClass = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));

  const teaching = assignments.map((a) => ({
    classId: a.class._id,
    className: a.class.name,
    academicYear: a.class.academicYear,
    subjectId: a.subject._id,
    subjectCode: a.subject.code,
    subjectName: a.subject.name,
    topics: a.subject.topics.map((t) => ({ id: t._id, name: t.name })),
    studentCount: countByClass[String(a.class._id)] || 0,
  }));

  res.json({ success: true, data: { teaching, totalClasses: classIds.length } });
}

const profileShape = (u) => ({
  name: u.name, email: u.email, role: u.role, rollNumber: u.rollNumber || '', phone: u.phone || '', bio: u.bio || '',
  preferences: {
    notifyAssignments: u.preferences?.notifyAssignments ?? true,
    notifyDeadlines: u.preferences?.notifyDeadlines ?? true,
    notifyMarks: u.preferences?.notifyMarks ?? true,
    notifyAnnouncements: u.preferences?.notifyAnnouncements ?? true,
    dailyStudyMinutes: u.preferences?.dailyStudyMinutes ?? 60,
  },
  createdAt: u.createdAt, passwordChangedAt: u.passwordChangedAt || null,
});

// GET /api/me/profile: MY profile and settings.
export async function getProfile(req, res) {
  res.json({ success: true, data: { profile: profileShape(req.user.doc) } });
}

// PATCH /api/me/profile: change phone, short bio and preferences. Name, email and role are set by the school (admin).
export async function updateProfile(req, res) {
  const { phone, bio, preferences } = req.valid.body;
  const set = {};
  if (phone !== undefined) set.phone = phone;
  if (bio !== undefined) set.bio = bio;
  for (const [k, v] of Object.entries(preferences || {})) set[`preferences.${k}`] = v;
  const u = await User.findByIdAndUpdate(req.user.id, { $set: set }, { returnDocument: 'after', runValidators: true });
  res.json({ success: true, data: { profile: profileShape(u) } });
}
