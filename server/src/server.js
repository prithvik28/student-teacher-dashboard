// Entry point: connect to the database, then start listening for requests.
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

const app = createApp();

try {
  await connectDB(env.mongoUri);
  console.log('MongoDB connected');
} catch (err) {
  // Keep the server up so /api/health can report the problem.
  console.error('MongoDB connection failed:', err.message);
}

app.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
});
