import mongoose from 'mongoose';

// A class / section, e.g. "BSc CS – Sem 3 A".
const classSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    academicYear: { type: String, required: true, trim: true, maxlength: 20 }, // e.g. "2026-27"
  },
  { timestamps: true },
);
classSchema.index({ name: 1, academicYear: 1 }, { unique: true });

export const ClassGroup = mongoose.model('Class', classSchema);
