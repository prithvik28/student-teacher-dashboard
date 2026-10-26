import mongoose from 'mongoose';

// One student's marks in one assessment, broken down by topic.
// class and subject are copied from the assessment so analytics queries stay simple and fast.
const topicScoreSchema = new mongoose.Schema(
  {
    topic: { type: mongoose.Schema.Types.ObjectId, required: true },
    obtained: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const resultSchema = new mongoose.Schema(
  {
    assessment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    absent: { type: Boolean, default: false }, // absent = not counted in averages (not the same as 0)
    topicScores: { type: [topicScoreSchema], default: [] },
    total: { type: Number, default: 0, min: 0 },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);
resultSchema.index({ assessment: 1, student: 1 }, { unique: true }); // one result per student per assessment
resultSchema.index({ student: 1, subject: 1 });

export const AssessmentResult = mongoose.model('AssessmentResult', resultSchema);
