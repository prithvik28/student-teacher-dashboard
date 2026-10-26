import mongoose from 'mongoose';

// Topics are EMBEDDED inside the subject: a subject has a short, fixed list of topics,
// and we almost always need them together. Each topic still gets its own _id,
// so marks can point to a specific topic later.
const topicSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
});

const subjectSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 20 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    topics: { type: [topicSchema], default: [] },
  },
  { timestamps: true },
);

export const Subject = mongoose.model('Subject', subjectSchema);
