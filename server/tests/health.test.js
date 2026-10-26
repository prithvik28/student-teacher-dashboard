import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';

const app = createApp();

describe('GET /api/health', () => {
  it('returns 503 when the database is not connected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.data.database).toBe('disconnected');
  });

  describe('with a database', () => {
    let mongo;
    beforeAll(async () => {
      mongo = await MongoMemoryServer.create(); // throwaway MongoDB just for tests
      await connectDB(mongo.getUri());
    });
    afterAll(async () => {
      await disconnectDB();
      await mongo?.stop();
    });

    it('returns 200 and database "connected"', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ success: true, data: { server: 'running', database: 'connected' } });
    });
  });
});

describe('unknown API route', () => {
  it('returns a JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
