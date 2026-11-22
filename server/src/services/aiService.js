// Talks to OpenAI. ONLY the server ever sees the API key; the browser never does.
// If no key is set, we run in "demo mode" and return a canned answer, so the app works without paying for AI.

// Read settings every time (not once at start) so tests can switch modes.
export function getAiConfig() {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  return {
    apiKey,
    mode: apiKey ? 'openai' : 'demo',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    timeoutMs: Number(process.env.OPENAI_TIMEOUT_MS) || 20000,
    maxAnswerTokens: 700,
  };
}

// Remove personal details BEFORE anything leaves our server or is saved.
export function redactPersonalInfo(text) {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email removed]')
    // phone-like numbers: 10+ digits, optionally in groups (e.g. +91 98765 43210). Short maths numbers are left alone.
    .replace(/(?<![\d.])\+?\d{2,}(?:[\s-]?\d{3,}){0,3}(?![\d.])/g, (m) => (m.replace(/\D/g, '').length >= 10 ? '[number removed]' : m));
}

export const SYSTEM_PROMPT = [
  'You are a friendly study helper for college students.',
  'Explain concepts step by step in simple English, with a short worked example when it helps.',
  'If a question looks like a graded assignment or exam, explain the method and give a similar example instead of the final answer.',
  'Only help with academic topics. Politely refuse anything else, and anything harmful.',
  'If you are not sure, say so. Never invent facts or sources.',
  'Keep answers under 300 words. Use plain text (no Markdown tables).',
].join(' ');

export const PERSONAL_PROMPT = [
  'You are also this student\'s personal tutor. Below is a summary of their own topic levels (no names).',
  'Use it to suggest what to study next, explain their trends kindly, and recommend practice for weak topics first.',
  'Be encouraging and specific. Never shame the student.',
].join(' ');

export class AiUnavailableError extends Error {}

function demoAnswer(question, subjectName, context) {
  return [
    'DEMO MODE: no OpenAI API key is set on the server, so this is a sample answer, not real AI.',
    ...(context ? ['', 'In personalised mode, the AI would also use this summary of your topic levels:', context] : []),
    '',
    `You asked${subjectName ? ` about ${subjectName}` : ''}: "${question.slice(0, 120)}${question.length > 120 ? '…' : ''}"`,
    '',
    'A real answer would explain the idea step by step with an example.',
    'To turn on real answers, add OPENAI_API_KEY to server/.env and restart the server (see the README).',
  ].join('\n');
}

// Returns { answer, mode }. Throws AiUnavailableError with a friendly message if OpenAI fails.
// context (optional): a short summary of the student's own topic levels for the personalised tutor.
export async function askAi({ question, subjectName, context }) {
  const cfg = getAiConfig();
  if (cfg.mode === 'demo') return { answer: demoAnswer(question, subjectName, context), mode: 'demo' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.model,
        max_completion_tokens: cfg.maxAnswerTokens,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...(context ? [{ role: 'system', content: `${PERSONAL_PROMPT}\n${context}` }] : []),
          { role: 'user', content: subjectName ? `Subject: ${subjectName}\nQuestion: ${question}` : question },
        ],
      }),
    });
    if (!res.ok) {
      // Log the reason for the developer (never the key), show the student a simple message.
      const detail = await res.json().catch(() => ({}));
      console.error(`OpenAI error ${res.status}: ${detail?.error?.code || detail?.error?.message || 'unknown'}`);
      if (res.status === 401) throw new AiUnavailableError('The AI service is not set up correctly. Please tell your teacher or the project team.');
      if (res.status === 429) throw new AiUnavailableError('The AI service is busy right now. Please try again in a minute.');
      throw new AiUnavailableError('The AI service is unavailable right now. Please try again later.');
    }
    const data = await res.json();
    const answer = data?.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new AiUnavailableError('The AI did not return an answer. Please try rephrasing your question.');
    return { answer: answer.slice(0, 10000), mode: 'openai' };
  } catch (err) {
    if (err instanceof AiUnavailableError) throw err;
    if (err.name === 'AbortError') throw new AiUnavailableError('The AI took too long to answer. Please try again.');
    console.error('OpenAI request failed:', err.message);
    throw new AiUnavailableError('The AI service is unavailable right now. Please try again later.');
  } finally {
    clearTimeout(timer);
  }
}
