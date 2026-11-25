
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

import { env } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/index.js';

async function main() {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI is missing.');
  }

  await connectDB(env.mongoUri);

  // Never reset or overwrite an existing Admin account.
  const existingAdmin = await User.findOne({ role: 'admin' }).select('_id');

  if (existingAdmin) {
    console.log('An Admin account already exists. No changes made.');
    return;
  }

  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || 'School Admin';
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD are required.'
    );
  }

  if (password.length < 24) {
    throw new Error('Bootstrap password must contain at least 24 characters.');
  }

  const existingUser = await User.findOne({ email }).select('_id');

  if (existingUser) {
    throw new Error(
      'This email already belongs to an account. Choose another email.'
    );
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);

  await User.create({
    name,
    email,
    role: 'admin',
    status: 'active',
    passwordHash,
    mustChangePassword: true,
  });

  console.log(`Admin account created successfully for ${email}.`);
  console.log('The Admin must change the password at first login.');
}

main()
  .catch((error) => {
    console.error('Admin bootstrap failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
