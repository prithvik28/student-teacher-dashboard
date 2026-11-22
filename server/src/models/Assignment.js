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
    // Remedial learning: a remedial assignment targets chosen students and one weak topic.
    kind: { type: String, enum: ['regular', 'remedial'], default: 'regular' },
    targetStudents: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [] }, // empty = whole class
    topic: { type: mongoose.Schema.Types.ObjectId }, // _id of a topic inside Subject.topics (remedial only)
    topicName: { type: String, trim: true, maxlength: 100 },
    // Each student's topic % when the remedial work was assigned, to compare before vs after.
    baseline: { type: [{ student: mongoose.Schema.Types.ObjectId, percentage: Number, _id: false }], default: [] },
    maxMarks: { type: Number, min: 1, max: 1000 }, // optional: lets teachers give marks to a submission
    closedAt: Date,
  },
  { timestamps: true },
);
assignmentSchema.index({ class: 1, subject: 1, dueAt: -1 });
assignmentSchema.index({ targetStudents: 1 });

export const Assignment = mongoose.model('Assignment', assignmentSchema);
