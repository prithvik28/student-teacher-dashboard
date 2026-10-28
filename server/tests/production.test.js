import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';

// Production mode: one server gives both the API and the React website.
let dir;
let app;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.writeFileSync(path.join(dir, 'assets', 'app.js'), 'console.log(1)');
  app = createApp({ clientDist: dir });
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('serving the built website', () => {
  it('serves index.html for app pages like /teacher/marks', async () => {
    const res = await request(app).get('/teacher/marks');
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="root"');
  });

  it('serves built files', async () => {
    const res = await request(app).get('/assets/app.js');
    expect(res.status).toBe(200);
    expect(res.text).toContain('console.log');
  });

  it('unknown API routes still give a JSON 404, not the website', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Route not found');
  });

  it('keeps security headers on pages', async () => {
    const res = await request(app).get('/');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('without a built app, there is no website fallback', async () => {
    const res = await request(createApp()).get('/teacher/marks');
    expect(res.status).toBe(404);
  });
});
