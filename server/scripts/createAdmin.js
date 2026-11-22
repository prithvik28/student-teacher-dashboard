// Creates the admin account (or gives an existing admin a new one-time password).
//   npm run create-admin
//   npm run create-admin -- --email principal@college.edu --name "Dr. Rao"
// It prints a ONE-TIME password. Sign in with it, and the app makes you choose your own password.
// Works against whatever database MONGODB_URI in server/.env points to (local or Atlas).
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { generateTempPassword } from '../src/services/passwordService.js';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

async function main() {
  if (!env.mongoUri) throw new Error('MONGODB_URI is missing in server/.env.');
  const email = arg('email', 'admin@demo.local').trim().toLowerCase();
  const name = arg('name', 'Admin');
  await connectDB(env.mongoUri);

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, env.bcryptRounds);
  const existing = await User.findOne({ email });

  if (existing && existing.role !== 'admin') throw new Error(`${email} already belongs to a ${existing.role}. Use a different --email.`);
  if (existing) {
    existing.set({ passwordHash, mustChangePassword: true, status: 'active', passwordChangedAt: new Date() });
    await existing.save();
    console.log(`Admin ${email} already existed: it has a NEW one-time password.`);
  } else {
    await User.create({ name, email, role: 'admin', passwordHash, mustChangePassword: true });
    console.log(`Admin account created: ${email}`);
  }
  console.log(`One-time password: ${tempPassword}`);
  console.log('Sign in with it now. The app will ask you to choose your own password. Do not share or screenshot it.');
}

main()
  .catch((err) => {
    console.error('Could not create the admin:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
