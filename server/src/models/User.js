import mongoose from 'mongoose';

// One collection for everyone who can sign in. "role" decides what they may do.
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true, // creates a unique index: no two accounts with the same email
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    // select: false = never loaded unless we explicitly ask for it (only the login check does)
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'teacher', 'admin'], required: true },
    status: { type: String, enum: ['active', 'disabled'], default: 'active' },
    rollNumber: { type: String, trim: true, maxlength: 30 },
    // Students only: permanent school-wide number (1, 2, 3 ...). Part of the login ID
    // (e.g. rahulsharma001@bmspc.ac.in). Never changes, never reused. Given out by the server.
    studentId: { type: Number, min: 1 },
    isDemo: { type: Boolean, default: false }, // true for synthetic seed accounts
    // true = the user must choose a new password before they can use the app
    // (set for new accounts and after an admin resets a password)
    mustChangePassword: { type: Boolean, default: false },
    // When the password last changed. Sessions (JWTs) issued BEFORE this time stop working,
    // so a reset password logs the old sessions out everywhere.
    passwordChangedAt: { type: Date },
    // Profile / settings the user can change themselves
    phone: { type: String, trim: true, maxlength: 20, default: '' },
    bio: { type: String, trim: true, maxlength: 300, default: '' },
    preferences: {
      notifyAssignments: { type: Boolean, default: true },
      notifyDeadlines: { type: Boolean, default: true },
      notifyMarks: { type: Boolean, default: true },
      notifyAnnouncements: { type: Boolean, default: true },
      dailyStudyMinutes: { type: Number, min: 10, max: 600, default: 60 },
    },
  },
  { timestamps: true }, // adds createdAt and updatedAt automatically
);

// Unique only where it exists (teachers and admins have no studentId).
userSchema.index({ studentId: 1 }, { unique: true, partialFilterExpression: { studentId: { $type: 'number' } } });

// Whenever a user is turned into JSON (sent to the browser), strip private fields.
userSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
