import mongoose from 'mongoose';

// Homework / project for ONE class in ONE subject.
// Life cycle: draft (only the teacher sees it) -> published (students see it and can submit) -> closed (no more submissions).
const assignmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    instructions: { type: String, trim: true, maxlength: 5000, default: '' },
    dueAt: { type: Date, required: true },
    status: { type: String, enum: ['draft', 'published', 'closed'], default: 'draft' },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    publishedAt: Date,
    closedAt: Date,
  },
  { timestamps: true },
);
assignmentSchema.index({ class: 1, subject: 1, dueAt: -1 });

export const Assignment = mongoose.model('Assignment', assignmentSchema);
