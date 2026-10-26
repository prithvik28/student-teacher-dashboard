// Thresholds that turn a topic percentage into a category.
// These are PROVISIONAL defaults: the institution should confirm them. Change them in server/.env.
const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : d);

export const analyticsConfig = {
  strongMin: num(process.env.THRESHOLD_STRONG, 75), // >= 75%  -> Strong
  improvementMin: num(process.env.THRESHOLD_IMPROVEMENT, 50), // 50–74% -> Needs improvement, below -> Needs support
  // A topic must appear in at least this many assessments before we label it.
  // One bad day should never label a student.
  minAssessments: num(process.env.MIN_ASSESSMENTS_FOR_CATEGORY, 2),
};
