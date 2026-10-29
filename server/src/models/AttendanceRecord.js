import mongoose from 'mongoose';

// The attendance register for ONE class session: one class (section), one subject, one day.
// One document per session with an entries array (not one document per student), so a term of
// attendance for 255 students stays at a few hundred documents and seeding on Atlas stays fast.
const entrySchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['present', 'absent', 'late'], required: true }, // late still counts as attended
  },
  { _id: false },
);

const attendanceRecordSchema = new mongoose.Schema(
  {
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // who took / last saved the register
    date: { type: Date, required: true }, // the day, stored as midnight UTC (like assessment dates)
    entries: { type: [entrySchema], default: [] },
  },
  { timestamps: true },
);
attendanceRecordSchema.index({ class: 1, subject: 1, date: 1 }, { unique: true }); // one register per class + subject + day
attendanceRecordSchema.index({ 'entries.student': 1 }); // "my attendance" for students

export const AttendanceRecord = mongoose.model('AttendanceRecord', attendanceRecordSchema);
