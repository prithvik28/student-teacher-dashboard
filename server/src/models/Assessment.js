import mongoose from 'mongoose';

// One test / quiz / exam for ONE class in ONE subject.
// "topics" says which topics it covered and how many marks each topic was worth.
// We copy the topic name in (a "snapshot") so old assessments still read correctly if a topic is renamed.
const assessmentTopicSchema = new mongoose.Schema(
  {
    topic: { type: mongoose.Schema.Types.ObjectId, required: true }, // _id of a topic inside Subject.topics
    name: { type: String, required: true, trim: true, maxlength: 100 },
    maxMarks: { type: Number, required: true, min: 1, max: 1000 },
  },
  { _id: false },
);

const assessmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: ['quiz', 'unit_test', 'midterm', 'final', 'practical', 'other'], required: true },
    date: { type: Date, required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    topics: {
      type: [assessmentTopicSchema],
      validate: [(v) => v.length > 0, 'An assessment needs at least one topic.'],
    },
    totalMax: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);
assessmentSchema.index({ class: 1, subject: 1, date: -1 });

export const Assessment = mongoose.model('Assessment', assessmentSchema);
