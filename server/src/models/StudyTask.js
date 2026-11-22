import mongoose from 'mongoose';

// One item in a student's study planner ("Revise Derivatives – 30 min" on 2026-11-23).
// day is a plain YYYY-MM-DD string in India time, so "today" never shifts with time zones.
const studyTaskSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    subjectName: { type: String, trim: true, maxlength: 80, default: '' },
    day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    minutes: { type: Number, min: 5, max: 600, default: 30 },
    kind: { type: String, enum: ['study', 'revision', 'practice', 'exam_prep'], default: 'study' },
    done: { type: Boolean, default: false },
    doneAt: { type: Date, default: null },
  },
  { timestamps: true },
);
studyTaskSchema.index({ student: 1, day: 1 });

export const StudyTask = mongoose.model('StudyTask', studyTaskSchema);
