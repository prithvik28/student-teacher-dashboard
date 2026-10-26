import { analyticsConfig } from '../config/analytics.js';

// PURE functions (no database): easy to test and to explain.
// Topic percentage = (sum of marks obtained in that topic) / (sum of max marks for that topic) × 100.
// Summing first (instead of averaging percentages) means a 20-mark topic counts more than a 5-mark one.

export const round1 = (n) => Math.round(n * 10) / 10;

export function categorize(percentage, assessmentCount, cfg = analyticsConfig) {
  if (assessmentCount < cfg.minAssessments) return 'not_enough_data';
  if (percentage >= cfg.strongMin) return 'strong';
  if (percentage >= cfg.improvementMin) return 'needs_improvement';
  return 'needs_support';
}

// assessments: [{ _id, title, date, topics: [{ topic, name, maxMarks }], totalMax }]
// results:     [{ assessment, absent, topicScores: [{ topic, obtained }], total }]  (one student, OR a whole class)
export function topicBreakdown(assessments, results, cfg = analyticsConfig) {
  const byId = new Map(assessments.map((a) => [String(a._id), a]));
  const topics = new Map(); // topicId -> { name, obtained, max, assessments:Set }

  for (const r of results) {
    if (r.absent) continue;
    const a = byId.get(String(r.assessment));
    if (!a) continue;
    for (const t of a.topics) {
      const score = r.topicScores.find((s) => String(s.topic) === String(t.topic));
      if (!score) continue;
      const key = String(t.topic);
      if (!topics.has(key)) topics.set(key, { name: t.name, obtained: 0, max: 0, assessments: new Set() });
      const agg = topics.get(key);
      agg.obtained += score.obtained;
      agg.max += t.maxMarks;
      agg.assessments.add(String(a._id));
    }
  }

  return [...topics.entries()].map(([topicId, agg]) => {
    const percentage = round1((agg.obtained / agg.max) * 100);
    const assessmentCount = agg.assessments.size;
    return { topicId, name: agg.name, obtained: agg.obtained, max: agg.max, percentage, assessmentCount, category: categorize(percentage, assessmentCount, cfg) };
  });
}

// Overall % across all assessments the student sat (absences skipped).
export function overall(assessments, results) {
  const byId = new Map(assessments.map((a) => [String(a._id), a]));
  let obtained = 0;
  let max = 0;
  let count = 0;
  for (const r of results) {
    const a = byId.get(String(r.assessment));
    if (!a || r.absent) continue;
    obtained += r.total;
    max += a.totalMax;
    count += 1;
  }
  return { percentage: max ? round1((obtained / max) * 100) : null, assessmentCount: count };
}

// One point per assessment, oldest first: { title, date, percentage | null (absent) }
export function trend(assessments, results) {
  const byAssessment = new Map(results.map((r) => [String(r.assessment), r]));
  return [...assessments]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .filter((a) => byAssessment.has(String(a._id)))
    .map((a) => {
      const r = byAssessment.get(String(a._id));
      return { assessmentId: String(a._id), title: a.title, date: a.date, percentage: r.absent ? null : r.percentage, absent: r.absent };
    });
}
