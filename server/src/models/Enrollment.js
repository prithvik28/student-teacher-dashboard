import mongoose from 'mongoose';

// Links a student to a class. "Which students are in Class A?" = find enrollments for Class A.
const enrollmentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
  },
  { timestamps: true },
);
enrollmentSchema.index({ student: 1, class: 1 }, { unique: true }); // no double enrollment
enrollmentSchema.index({ class: 1 });

export const Enrollment = mongoose.model('Enrollment', enrollmentSchema);
