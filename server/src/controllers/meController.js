import { Enrollment, TeachingAssignment } from '../models/index.js';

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
