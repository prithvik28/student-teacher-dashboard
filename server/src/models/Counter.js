import mongoose from 'mongoose';

// Named counters, e.g. { _id: 'studentId', seq: 255 } = the last student ID handed out.
// Incremented atomically ($inc), so two admins adding students at the same moment never get the same ID,
// and the value only ever goes up, so an ID is never reused (even after a student is removed).
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const Counter = mongoose.model('Counter', counterSchema);
