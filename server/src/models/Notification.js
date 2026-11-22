import mongoose from 'mongoose';

// One message in a user's notification centre (new assignment, deadline, marks, feedback, announcement, remedial work).
// key (optional) stops duplicates, e.g. only ONE "deadline tomorrow" reminder per student per assignment.
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['assignment', 'deadline', 'marks', 'feedback', 'announcement', 'remedial', 'system'], required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, trim: true, maxlength: 1000, default: '' },
    link: { type: String, trim: true, maxlength: 200, default: '' }, // a page inside the app, e.g. /student/assignments/<id>
    key: { type: String, maxlength: 120 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } });

export const Notification = mongoose.model('Notification', notificationSchema);
