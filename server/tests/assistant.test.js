import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AiQuestion } from '../src/models/index.js';
import { redactPersonalInfo } from '../src/services/aiService.js';
import { startTestDb, stopTestDb, signIn } from './helpers.js';

const app = createApp();
let mongo;
let data;

const users = {};

beforeAll(async () => {
  process.env.AI_QUESTIONS_PER_HOUR = '5';
  process.env.GEMINI_API_KEY = '';
  ({ mongo, data } = await startTestDb());
  // Sign in once per account (the login rate limit would block repeated sign-ins).
  for (const n of [1, 2, 3, 4, 5]) users[`s${n}`] = await signIn(app, `student${n}@demo.local`);
  users.t = await signIn(app, 'teacher.maths@demo.local');
});
afterAll(() => stopTestDb(mongo));
afterEach(() => {
  process.env.GEMINI_API_KEY = '';
  vi.restoreAllMocks();
});

const ask = (who, body) => who.agent.post('/api/assistant/ask').set('X-CSRF-Token', who.csrf).send(body);

// Fake OpenAI: only calls to api.openai.com are intercepted; supertest still uses the real network.
// Fake Gemini: never allows a real external API request.
function fakeGemini(status, body) {
  const calls = [];

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) {
      throw new Error(`Unexpected external request blocked: ${url}`);
    }

    calls.push({ url, opts, body: JSON.parse(opts.body) });

    return {
      ok: status < 400,
      status,
      json: async () => body,
    };
  });

  return calls;
}

describe('redactPersonalInfo', () => {
  it('removes emails and phone numbers but keeps maths', () => {
    expect(redactPersonalInfo('mail me at aarav.k@gmail.com')).toBe('mail me at [email removed]');
    expect(redactPersonalInfo('call +91 98765 43210 now')).toBe('call [number removed] now');
    expect(redactPersonalInfo('call 9876543210')).toBe('call [number removed]');
    expect(redactPersonalInfo('what is 1 2 3 4 5 6 7 8 9 10 summed?')).toBe('what is 1 2 3 4 5 6 7 8 9 10 summed?');
    expect(redactPersonalInfo('derivative of 3.14159265358 x^2')).toBe('derivative of 3.14159265358 x^2');
  });
});


describe('AI assistant', () => {
  it('options: demo mode and only my subjects', async () => {
    const s1 = users.s1;
    const res = await s1.agent.get('/api/assistant/options');

    expect(res.body.data.mode).toBe('demo');
    expect(res.body.data.subjects.map((s) => s.name).sort()).toEqual(['Mathematics', 'Physics']);
  });

  it('demo mode answers without calling Gemini and saves history', async () => {
    const calls = fakeGemini(200, {});
    const s1 = users.s1;

    const res = await ask(s1, {
      question: 'What is a derivative?',
      subjectId: String(data.maths._id),
    });

    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('demo');
    expect(res.body.data.answer).toMatch(/DEMO MODE/);
    expect(calls).toHaveLength(0);
    expect(await AiQuestion.countDocuments({ student: data.s1._id })).toBe(1);
  });

  it('Gemini mode: sends only the redacted question + subject, never the key to the browser', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key-not-real';

    const calls = fakeGemini(200, {
      candidates: [
        {
          content: {
            parts: [{ text: 'A derivative measures rate of change.' }],
          },
        },
      ],
    });

    const s2 = users.s2;

    const res = await ask(s2, {
      question: 'I am diya@demo.local, explain limits',
      subjectId: String(data.maths._id),
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      mode: 'gemini',
      answer: 'A derivative measures rate of change.',
      redacted: true,
    });

    expect(JSON.stringify(res.body)).not.toContain('test-gemini-key-not-real');
    expect(calls).toHaveLength(1);
    expect(calls[0].opts.headers['x-goog-api-key']).toBe('test-gemini-key-not-real');

    const prompt = calls[0].body.contents[0].parts[0].text;

    expect(prompt).toContain('Subject: Mathematics');
    expect(prompt).toContain('[email removed]');
    expect(prompt).not.toContain('diya@demo.local');
  });

  it('Gemini errors become a friendly 503 and nothing is saved', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key-not-real';

    fakeGemini(429, {
      error: { message: 'Quota exceeded' },
    });

    vi.spyOn(console, 'error').mockImplementation(() => {});

    const s3 = users.s3;
    const before = await AiQuestion.countDocuments();

    const res = await ask(s3, {
      question: 'Explain Newton second law',
    });

    expect(res.status).toBe(503);
    expect(res.body.error.message).toMatch(/limit|busy/i);
    expect(await AiQuestion.countDocuments()).toBe(before);
  });

  it.each([
    ['too short', { question: 'hi' }],
    ['too long', { question: 'x'.repeat(1001) }],
    ['a bad subject id', { question: 'What is a vector?', subjectId: 'abc' }],
    ['an unknown field', { question: 'What is a vector?', model: 'gpt-5' }],
  ])('rejects %s', async (_l, body) => {
    const s1 = users.s1;
    expect((await ask(s1, body)).status).toBe(400);
  });

  it('refuses a subject the student does not study', async () => {
    const s4 = users.s4;
    expect((await ask(s4, { question: 'What is velocity?', subjectId: String(data.physics._id) })).status).toBe(403);
  });

  it('teachers cannot use the student assistant; CSRF is required', async () => {
    const { t } = users;
    expect((await ask(t, { question: 'What is a derivative?' })).status).toBe(403);
    const s1 = users.s1;
    expect((await s1.agent.post('/api/assistant/ask').send({ question: 'What is a derivative?' })).status).toBe(403);
  });

  it('history is private and can be cleared', async () => {
    const s1 = users.s1;
    const s2 = users.s2;
    const mine = (await s1.agent.get('/api/assistant/history')).body.data.items;
    expect(mine.length).toBeGreaterThan(0);
    const theirs = (await s2.agent.get('/api/assistant/history')).body.data.items;
    expect(theirs.every((q) => !mine.some((m) => m.id === q.id))).toBe(true);
    const cleared = await s1.agent.delete('/api/assistant/history').set('X-CSRF-Token', s1.csrf);
    expect(cleared.body.data.deleted).toBe(mine.length);
    expect((await s1.agent.get('/api/assistant/history')).body.data.items).toHaveLength(0);
    expect((await s2.agent.get('/api/assistant/history')).body.data.items.length).toBe(theirs.length);
  });

  it('limits questions per student per hour', async () => {
    const s5 = users.s5;
    for (let i = 0; i < 5; i += 1) expect((await ask(s5, { question: `Question number ${i}` })).status).toBe(200);
    const blocked = await ask(s5, { question: 'One more question' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toMatch(/limit/);
  });
});
