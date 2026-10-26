import { dbStatus } from '../config/db.js';

// GET /api/health -> tells us whether the server is running and the database is reachable.
export function getHealth(req, res) {
  const db = dbStatus();
  const ok = db === 'connected';
  res.status(ok ? 200 : 503).json({
    success: ok,
    data: { server: 'running', database: db, time: new Date().toISOString() },
  });
}
