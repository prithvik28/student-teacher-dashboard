
export function getAiConfig() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  return {
    apiKey,
    mode: apiKey ? 'gemini' : 'demo',
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS) || 20000,
    maxAnswerTokens: 700,
  };
}

// Remove personal information before sending questions to the AI.
export function redactPersonalInfo(text) {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email removed]')
    .replace(/(?<![\d.])\+?\d{2,}(?:[\s-]?\d{3,}){0,3}(?![\d.])/g,
      (m) => m.replace(/\D/g, '').length >= 10
        ? '[number removed]'
        : m
    );
}

export const SYSTEM_PROMPT = [
  'You are a friendly study helper for college students.',
  'Explain concepts step by step in simple English, with a short worked example when it helps.',
  'For graded assignments or exams, explain the method and give a similar example rather than simply completing the assessment.',
  'Only help with academic topics. Politely refuse harmful or unrelated requests.',
  'If unsure, say so. Never invent facts or sources.',
  'Keep answers under 300 words. Use plain text without Markdown tables.',
].join(' ');

export const PERSONAL_PROMPT = [
  'You are also this student\'s personal tutor.',
  'Use the supplied topic-level summary to suggest what to study next.',
  'Prioritise weaker topics and explain performance trends kindly.',
  'Be encouraging and never shame the student.',
].join(' ');

export class AiUnavailableError extends Error {}

function demoAnswer(question, subjectName, context) {
  return [
    'DEMO MODE: No Gemini API key is configured. This is a sample answer, not real AI.',
    ...(context ? ['', 'Personal study summary:', context] : []),
    '',
    `You asked${subjectName ? ` about ${subjectName}` : ''}: "${question.slice(0, 120)}"`,
    '',
    'A real answer would explain the idea step by step with an example.',
    'Configure GEMINI_API_KEY on the server to enable real AI.',
  ].join('\n');
}

export async function askAi({ question, subjectName, context }) {
  const cfg = getAiConfig();

  if (cfg.mode === 'demo') {
    return {
      answer: demoAnswer(question, subjectName, context),
      mode: 'demo',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  try {
    const prompt = [
      SYSTEM_PROMPT,
      context ? `${PERSONAL_PROMPT}\n${context}` : '',
      subjectName ? `Subject: ${subjectName}` : '',
      `Student question: ${question}`,
    ].filter(Boolean).join('\n\n');

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent`;

    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cfg.apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          maxOutputTokens: cfg.maxAnswerTokens,
          temperature: 0.7,
        },
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const detail = data?.error?.message || 'Unknown error';
      const errorDetails = await res.text();
      console.error(
         `Gemini request failed with status ${res.status}:`,
        errorDetails.slice(0, 1500)
      );

      if (res.status === 401 || res.status === 403) {
        throw new AiUnavailableError(
          'The AI service is not configured correctly. Please contact the project team.'
        );
      }

      if (res.status === 429) {
        throw new AiUnavailableError(
          'The free AI usage limit has been reached. Please try again later.'
        );
      }

      throw new AiUnavailableError(
        'The AI service is unavailable right now. Please try again later.'
      );
    }

    const answer = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();

    if (!answer) {
      throw new AiUnavailableError(
        'The AI did not return an answer. Please try rephrasing your question.'
      );
    }

    return {
      answer: answer.slice(0, 10000),
      mode: 'gemini',
    };
  } catch (err) {
    if (err instanceof AiUnavailableError) throw err;

    if (err.name === 'AbortError') {
      throw new AiUnavailableError(
        'The AI took too long to answer. Please try again.'
      );
    }

    console.error('Gemini request failed:', err.message);

    throw new AiUnavailableError(
      'The AI service is unavailable right now. Please try again later.'
    );
  } finally {
    clearTimeout(timer);
  }
}
