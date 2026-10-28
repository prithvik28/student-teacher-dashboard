// Fills the database with FAKE demo data for development.
//   npm run seed        -> only runs on an empty database
//   npm run seed:reset  -> DELETES all demo collections (users, classes, subjects, enrollments,
//                          teaching assignments, assessments, results, audit logs,
//                          assignments, submissions) first
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { createDemoData, DEMO_COLLECTIONS } from './demoData.js';

const reset = process.argv.includes('--reset');

async function main() {
  if (env.isProduction) throw new Error('Refusing to seed demo data when NODE_ENV=production.');
  if (env.seedDemoPassword.length < 8) throw new Error('Set SEED_DEMO_PASSWORD (8+ characters) in server/.env first.');

  await connectDB(env.mongoUri);

  if (reset) {
    for (const Model of DEMO_COLLECTIONS) await Model.deleteMany({});
    console.log('Reset: removed existing users, classes, subjects, enrollments, teaching assignments, assessments, results, audit logs, assignments and submissions.');
  } else if (await User.exists({})) {
    throw new Error('The database already has users. To wipe and re-create the demo data, run: npm run seed:reset');
  }

  await Promise.all(DEMO_COLLECTIONS.map((M) => M.syncIndexes())); // make sure unique indexes exist
  await createDemoData({ password: env.seedDemoPassword, rounds: env.bcryptRounds });

  console.log('Demo data created (all FAKE):');
  console.log('  Teachers: teacher.maths@demo.local, teacher.physics@demo.local');
  console.log('  Students: student1@demo.local ... student6@demo.local');
  console.log('  Fake marks: 5 assessments (Maths A x3, Physics A x1, Maths B x1)');
  console.log('  Fake assignments: 4 (1 draft, 2 published, 1 closed)');
  console.log('  Disabled account (to test blocking): disabled@demo.local');
  console.log('  Password for all: the SEED_DEMO_PASSWORD value in server/.env');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
