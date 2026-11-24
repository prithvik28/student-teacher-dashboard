// Entry point: check settings, connect to the database, then start listening for requests.
import { env, assertRequiredEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { startDeadlineReminderJob } from './jobs/deadlineReminders.js';

assertRequiredEnv();
// In production the server also serves the built React app from client/dist.
const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
const app = createApp(env.isProduction ? { clientDist } : {});

try {
  await connectDB(env.mongoUri);
  console.log('MongoDB connected');
} catch (err) {
  // Keep the server up so /api/health can report the problem.
  console.error('MongoDB connection failed:', err.message);
}

startDeadlineReminderJob();

app.listen(env.port, () => {
  console.log(env.isProduction ? `App listening on port ${env.port}` : `API listening on http://localhost:${env.port}`);
});
