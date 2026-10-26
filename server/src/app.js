// Builds the Express app (routes + middleware) WITHOUT starting it,
// so tests can use the app without opening a real network port.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';
import healthRoutes from './routes/healthRoutes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet()); // sensible security headers
  app.use(cors({ origin: env.clientOrigin, credentials: true })); // only our React app may call us
  app.use(express.json({ limit: '100kb' })); // parse JSON bodies, reject huge ones

  app.use('/api/health', healthRoutes);

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
