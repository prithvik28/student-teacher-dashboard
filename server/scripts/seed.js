// Fills the database with the FAKE course data (5 subjects, 10 teachers, 6 sections, ~255 students).
//   npm run seed        -> only runs on an empty database
//   npm run seed:reset  -> DELETES all demo collections (users, classes, subjects, enrollments,
//                          teaching assignments, assessments, results, audit logs,
//                          assignments, submissions, attendance) first
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { DEMO_COLLECTIONS } from './demoData.js';
import { createCourseData, TEACHERS, SUBJECTS } from './courseData.js';
import { teacherEmailCandidate } from '../src/services/accountIdentity.js';

const reset = process.argv.includes('--reset');

async function main() {
  const started = Date.now();
  if (env.isProduction) throw new Error('Refusing to seed demo data when NODE_ENV=production.');
  if (env.seedDemoPassword.length < 8) throw new Error('Set SEED_DEMO_PASSWORD (8+ characters) in server/.env first.');

  await connectDB(env.mongoUri);

  if (reset) {
    for (const Model of DEMO_COLLECTIONS) await Model.deleteMany({});
    console.log('Reset: removed existing users, classes, subjects, enrollments, teaching assignments, assessments, results, audit logs, assignments, submissions and attendance.');
  } else if (await User.exists({})) {
    throw new Error('The database already has users. To wipe and re-create the demo data, run: npm run seed:reset');
  }

  await Promise.all(DEMO_COLLECTIONS.map((M) => M.syncIndexes())); // make sure unique indexes exist
  console.log('Creating the course data (this can take a minute on Atlas)...');
  const c = await createCourseData({ password: env.seedDemoPassword, rounds: env.bcryptRounds });

  console.log('Course data created (all FAKE):');
  console.log(`  ${c.subjects} subjects, ${c.sections} sections (A-F), ${c.teachers} teachers, ${c.students} students`);
  console.log(`  ${c.assessments} assessments (${c.results} marks), ${c.assignments} assignments (${c.submissions} submissions)`);
  console.log(`  ${c.attendanceRegisters} attendance registers (${c.attendanceDays} class days per section × subject, ${c.lowAttendanceStudents} students with low attendance)`);
  console.log('  Teacher logins:');
  for (const t of TEACHERS) console.log(`    ${t.key.padEnd(4)} ${t.name.padEnd(16)} ${SUBJECTS.find((s) => s.key === t.subject).name.padEnd(13)} ${teacherEmailCandidate(t.name)}`);
  console.log('  Student logins: firstname+lastname+studentID@bmspc.ac.in (IDs 001-255, sections A-F in roll order; login IDs only, not mailboxes)');
  console.log('  Admin login: admin@demo.local');
  console.log('  Password for all: the SEED_DEMO_PASSWORD value in server/.env');
  console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
