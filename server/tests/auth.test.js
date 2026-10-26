import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { startTestDb, stopTestDb, signIn, cookieValue } from './helpers.js';

const app = createApp();
let mongo;
let data;

beforeAll(async () => {
  ({ mongo, data } = await startTestDb());
});
afterAll(() => stopTestDb(mongo));

describe('POST /api/auth/login', () => {
  it('signs in with correct details and sets secure cookies', async () => {
    const { res } = await signIn(app, 'student1@demo.local');
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ email: 'student1@demo.local', role: 'student' });
    const cookies = res.headers['set-cookie'].join(';');
    expect(cookies).toMatch(/std_session=[^;]+;.*HttpOnly/i);
    expect(cookies).toMatch(/SameSite=Lax/i);
    expect(cookieValue(res, 'std_csrf')).toHaveLength(64);
  });

  it('never returns the password hash', async () => {
    const { res } = await signIn(app, 'teacher.maths@demo.local');
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
  });

  it('accepts email in any letter case', async () => {
    const { res } = await signIn(app, 'Student2@Demo.Local');
    expect(res.status).toBe(200);
  });

  it('rejects a wrong password with a generic message', async () => {
    const { res } = await signIn(app, 'student3@demo.local', 'wrong-password');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Incorrect email or password.');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('gives the same message for an email that does not exist', async () => {
    const { res } = await signIn(app, 'nobody@demo.local');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Incorrect email or password.');
  });

  it('blocks a disabled account', async () => {
    const { res } = await signIn(app, 'disabled@demo.local');
    expect(res.status).toBe(403);
  });

  it('rejects NoSQL-injection style input', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });

  it('rejects unexpected extra fields (e.g. trying to set a role)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student1@demo.local', password: 'x', role: 'teacher' });
    expect(res.status).toBe(400);
  });

  it('rate-limits repeated attempts for the same email', async () => {
    let last;
    for (let i = 0; i < 6; i++) {
      last = await request(app).post('/api/auth/login').send({ email: 'student6@demo.local', password: 'bad-guess' });
    }
    expect(last.status).toBe(429); // LOGIN_RATE_LIMIT is 5 in tests
  });
});

describe('GET /api/auth/me', () => {
  it('returns 401 without a session', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 401 for a forged token', async () => {
    const fake = jwt.sign({ sub: String(data.s1._id), role: 'teacher' }, 'attacker-secret-attacker-secret-123');
    const res = await request(app).get('/api/auth/me').set('Cookie', `std_session=${fake}`);
    expect(res.status).toBe(401);
  });

  it('returns 401 for an expired token', async () => {
    const expired = jwt.sign({ sub: String(data.s1._id), role: 'student' }, process.env.JWT_SECRET, { expiresIn: -10 });
    const res = await request(app).get('/api/auth/me').set('Cookie', `std_session=${expired}`);
    expect(res.status).toBe(401);
  });

  it('uses the role from the database, not from the token', async () => {
    // A token signed with the right secret but claiming "teacher" for a student account
    const lying = jwt.sign({ sub: String(data.s1._id), role: 'teacher' }, process.env.JWT_SECRET);
    const res = await request(app).get('/api/auth/me').set('Cookie', `std_session=${lying}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('student');
  });

  it('returns the signed-in user', async () => {
    const { agent } = await signIn(app, 'student1@demo.local');
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('Aarav Demo');
  });
});

describe('POST /api/auth/logout', () => {
  it('requires the CSRF header', async () => {
    const { agent } = await signIn(app, 'student2@demo.local');
    const res = await agent.post('/api/auth/logout');
    expect(res.status).toBe(403);
  });

  it('signs out and the session stops working', async () => {
    const { agent, csrf } = await signIn(app, 'student2@demo.local');
    const out = await agent.post('/api/auth/logout').set('X-CSRF-Token', csrf);
    expect(out.status).toBe(200);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(401);
  });
});
