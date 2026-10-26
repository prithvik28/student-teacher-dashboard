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
    isDemo: { type: Boolean, default: false }, // true for synthetic seed accounts
  },
  { timestamps: true }, // adds createdAt and updatedAt automatically
);

// Whenever a user is turned into JSON (sent to the browser), strip private fields.
userSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
