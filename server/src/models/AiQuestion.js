import mongoose from 'mongoose';

// One question a student asked the AI assistant, and the answer.
// Privacy: only the student can see their own history, they can clear it, and records delete themselves after 90 days.
const aiQuestionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
    question: { type: String, required: true, maxlength: 1000 }, // stored AFTER personal details are removed
    answer: { type: String, required: true, maxlength: 10000 },
    mode: { type: String, enum: ['openai','gemini', 'demo'], required: true },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 }, // MongoDB TTL index: auto-delete after 90 days
  },
);
aiQuestionSchema.index({ student: 1, createdAt: -1 });

export const AiQuestion = mongoose.model('AiQuestion', aiQuestionSchema);
