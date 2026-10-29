import { studentSubjects, buildStudyPlan } from '../services/studentPerformanceService.js';
import { askAi, getAiConfig, redactPersonalInfo, AiUnavailableError } from '../services/aiService.js';
import { scoreBands } from '../config/analytics.js';
import { httpError } from '../utils/httpError.js';

// GET /api/study-plan/me: the signed-in student's OWN weak-topic plan (the id comes from the session).
// Built from the template map in config/studyPlanTemplates.js, so it works without any AI key.
export async function myStudyPlan(req, res) {
  const subjects = await studentSubjects(req.user.id);
  res.json({
    success: true,
    data: { subjects: buildStudyPlan(subjects), bands: scoreBands, aiAvailable: getAiConfig().mode === 'openai', generatedAt: new Date() },
  });
}

// POST /api/study-plan/me/personalise: optional "Personalise with AI" (only when a real OpenAI key is set).
// Reuses aiService: same system prompt, redaction, timeout and the per-student hourly AI limit.
// Only subject and topic NAMES are sent, never marks, percentages or the student's name.
export async function personalise(req, res) {
  if (getAiConfig().mode !== 'openai') {
    throw httpError(409, 'AI personalisation is turned off (no OpenAI key on the server). Your study plan above still works.');
  }
  const plan = buildStudyPlan(await studentSubjects(req.user.id));
  const focus = plan.filter((s) => s.topics.length).map((s) => `${s.subjectName}: ${s.topics.map((t) => t.name).join(', ')}`);
  if (!focus.length) throw httpError(409, 'There are no marks yet, so there is nothing to personalise.');

  const question = redactPersonalInfo(
    `Make a short, realistic 1-week study plan (about 30–45 minutes a day) for a college student who wants to improve these topics: ${focus.join('; ')}. ` +
      'For each day give the topic and 1–2 concrete practice tasks. Keep it under 250 words.',
  );
  try {
    const result = await askAi({ question, subjectName: undefined });
    res.json({ success: true, data: { answer: result.answer, mode: result.mode } });
  } catch (err) {
    if (err instanceof AiUnavailableError) throw Object.assign(httpError(503, err.message), { expose: true });
    throw err;
  }
}
