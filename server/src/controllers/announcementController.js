import mongoose from 'mongoose';
import { Announcement, Enrollment } from '../models/index.js';
import { teacherTeachesClassSubject } from '../services/accessService.js';
import { notifyUsers } from '../services/notificationService.js';
import { audit } from '../services/auditService.js';
import { httpError } from '../utils/httpError.js';

const shape = (a) => ({
  id: a._id, title: a.title, body: a.body, createdAt: a.createdAt,
  className: a.class?.name, subjectName: a.subject?.name, teacherName: a.createdBy?.name,
});

// POST /api/announcements (teacher): post to one class they teach; every student in it is notified.
export async function create(req, res) {
  const { classId, subjectId, title, body } = req.valid.body;
  if (!(await teacherTeachesClassSubject(req.user.id, classId, subjectId))) throw httpError(403, 'You do not teach this subject in this class.');
  const a = await Announcement.create({ title, body, class: classId, subject: subjectId, createdBy: req.user.id });
  const students = (await Enrollment.find({ class: classId }).select('student').lean()).map((e) => e.student);
  await notifyUsers(students, { type: 'announcement', title: `Announcement: ${title}`, body: body.slice(0, 300), link: '/student/announcements' });
  await audit(req.user.id, 'announcement.create', 'Announcement', a._id, null, { title, classId, subjectId });
  res.status(201).json({ success: true, data: { announcement: a } });
}

// GET /api/announcements: students see their classes'; teachers see their own posts.
export async function list(req, res) {
  let filter;
  if (req.user.role === 'student') {
    const classIds = (await Enrollment.find({ student: req.user.id }).select('class').lean()).map((e) => e.class);
    if (!classIds.length) return res.json({ success: true, data: { items: [] } });
    filter = { class: mongoose.trusted({ $in: classIds }) };
  } else {
    filter = { createdBy: req.user.id };
  }
  const items = await Announcement.find(filter).sort({ createdAt: -1 }).limit(50)
    .populate('class', 'name').populate('subject', 'name').populate('createdBy', 'name').lean();
  res.json({ success: true, data: { items: items.map(shape) } });
}

// DELETE /api/announcements/:id (teacher, own posts only)
export async function remove(req, res) {
  const a = await Announcement.findOne({ _id: req.valid.params.id, createdBy: req.user.id });
  if (!a) throw httpError(404, 'Announcement not found.');
  await audit(req.user.id, 'announcement.delete', 'Announcement', a._id, { title: a.title }, null);
  await a.deleteOne();
  res.json({ success: true, data: {} });
}
