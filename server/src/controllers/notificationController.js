import { Notification } from '../models/index.js';
import { ensureDeadlineReminders } from '../services/notificationService.js';
import { httpError } from '../utils/httpError.js';

const shape = (n) => ({ id: n._id, type: n.type, title: n.title, body: n.body, link: n.link, read: Boolean(n.readAt), createdAt: n.createdAt });

// GET /api/notifications?unread=true&page=1&limit=20: MY notifications only (newest first) + unread count.
export async function list(req, res) {
  if (req.user.role === 'student') await ensureDeadlineReminders(req.user.id);
  const { unread, page, limit } = req.valid.query;
  const filter = { user: req.user.id };
  if (unread === 'true') filter.readAt = null;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user.id, readAt: null }),
  ]);
  res.json({ success: true, data: { items: items.map(shape), total, unreadCount, page, pages: Math.max(1, Math.ceil(total / limit)) } });
}

// POST /api/notifications/:id/read
export async function markRead(req, res) {
  const n = await Notification.findOneAndUpdate({ _id: req.valid.params.id, user: req.user.id }, { readAt: new Date() }, { returnDocument: 'after' });
  if (!n) throw httpError(404, 'Notification not found.');
  res.json({ success: true, data: { notification: shape(n) } });
}

// POST /api/notifications/read-all
export async function markAllRead(req, res) {
  const r = await Notification.updateMany({ user: req.user.id, readAt: null }, { readAt: new Date() });
  res.json({ success: true, data: { updated: r.modifiedCount } });
}
