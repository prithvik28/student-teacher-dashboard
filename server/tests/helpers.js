import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createDemoData, DEMO_COLLECTIONS } from '../scripts/demoData.js';

export const DEMO_PASSWORD = 'demo-password-for-tests';

// Start a throwaway MongoDB and fill it with the fake demo data.
export async function startTestDb() {
  const mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri());
  await Promise.all(DEMO_COLLECTIONS.map((M) => M.syncIndexes()));
  const data = await createDemoData({ password: DEMO_PASSWORD, rounds: 4 });
  return { mongo, data };
}

export async function stopTestDb(mongo) {
  await disconnectDB();
  await mongo?.stop();
}

// Read one cookie's value out of a response's Set-Cookie headers.
export function cookieValue(res, name) {
  const header = (res.headers['set-cookie'] || []).find((c) => c.startsWith(`${name}=`));
  return header ? decodeURIComponent(header.split(';')[0].split('=')[1]) : undefined;
}

// Sign in with a supertest "agent" (it remembers cookies like a browser).
export async function signIn(app, email, password = DEMO_PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  return { agent, res, csrf: cookieValue(res, 'std_csrf') };
}
