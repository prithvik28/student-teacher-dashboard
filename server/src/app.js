// Builds the Express app (routes + middleware) WITHOUT starting it,
// so tests can use the app without opening a real network port.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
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
import { requireCsrf } from './middleware/csrf.js';
import { apiLimiter } from './middleware/rateLimits.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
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

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
