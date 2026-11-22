// Builds the Express app (routes + middleware) WITHOUT starting it,
// so tests can use the app without opening a real network port.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import meRoutes from './routes/meRoutes.js';
import classRoutes from './routes/classRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import assignmentRoutes from './routes/assignmentRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import studyPlanRoutes from './routes/studyPlanRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import remedialRoutes from './routes/remedialRoutes.js';
import studyTaskRoutes from './routes/studyTaskRoutes.js';
import { requireCsrf } from './middleware/csrf.js';
import { apiLimiter } from './middleware/rateLimits.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

// options.clientDist: folder with the built React app (client/dist). When given, Express serves the
// website too, so the whole app runs at ONE address in production (simple cookies, no CORS problems).
export function createApp({ clientDist } = {}) {
  const app = express();

  app.disable('x-powered-by');
  if (env.isProduction) app.set('trust proxy', 1); // correct client IPs behind a hosting proxy
  app.use(helmet()); // sensible security headers
  app.use(cors({ origin: env.clientOrigin, credentials: true })); // only our React app may call us
  app.use(express.json({ limit: '100kb' })); // parse JSON bodies, reject huge ones
  app.use(cookieParser()); // makes cookies available as req.cookies

  app.use('/api', apiLimiter);
  app.use('/api', requireCsrf); // every data-changing request needs the CSRF header

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/me', meRoutes);
  app.use('/api/classes', classRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/assessments', assessmentRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/assignments', assignmentRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/study-plan', studyPlanRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/announcements', announcementRoutes);
  app.use('/api/remedial', remedialRoutes);
  app.use('/api/study-tasks', studyTaskRoutes);

  app.use('/api', notFound);

  if (clientDist && fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    // Any other address (e.g. /teacher/marks) gets the React app, and React Router shows the right page.
    app.get('/{*page}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
