import mongoose from 'mongoose';

// "Teacher X teaches Subject Y to Class Z."
// This is the teacher's permission scope: a teacher may only see classes listed here.
const teachingAssignmentSchema = new mongoose.Schema(
  {
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  },
  { timestamps: true },
);
teachingAssignmentSchema.index({ teacher: 1, class: 1, subject: 1 }, { unique: true });

export const TeachingAssignment = mongoose.model('TeachingAssignment', teachingAssignmentSchema);
