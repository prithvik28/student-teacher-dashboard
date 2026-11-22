import mongoose from 'mongoose';

// A student's submission for one assignment. One per student per assignment (re-submitting updates it).
// "Late" is NOT stored: it is worked out when reading (submittedAt > dueAt), so it stays correct if the teacher moves the deadline.
// No file uploads yet: students give a short note and/or a link (e.g. a Google Drive link).
const submissionSchema = new mongoose.Schema(
  {
    assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    note: { type: String, trim: true, maxlength: 2000, default: '' },
    link: { type: String, trim: true, maxlength: 500, default: '' },
    submittedAt: { type: Date, required: true },
    // Teacher evaluation (optional)
    marks: { type: Number, min: 0, max: 1000 },
    feedback: { type: String, trim: true, maxlength: 2000, default: '' },
    evaluatedAt: Date,
    evaluatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);
submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

export const Submission = mongoose.model('Submission', submissionSchema);
