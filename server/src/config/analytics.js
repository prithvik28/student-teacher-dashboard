// Thresholds that turn a topic percentage into a category.
// These are PROVISIONAL defaults: the institution should confirm them. Change them in server/.env.
const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : d);

// FOUR performance levels, used for EVERY mark / percentage in the app (marks, analytics, charts,
// attendance, study plan, remedial learning, report card). Change them in server/.env if needed.
//   Strong performance   (mint green)  >= strongMin        (default 80%)
//   Satisfactory         (sky blue)    satisfactoryMin..   (default 60–79%)
//   Needs improvement    (soft peach)  remedialBelow..     (default 40–59%)
//   Remedial recommended (soft rose)   <  remedialBelow    (default below 40%)
// The React app uses the same numbers in client/src/utils/scoreBand.js (a client test checks they match).
export const scoreBands = {
  strongMin: num(process.env.LEVEL_STRONG_MIN, 80),
  satisfactoryMin: num(process.env.LEVEL_SATISFACTORY_MIN, 60),
  remedialBelow: num(process.env.LEVEL_REMEDIAL_BELOW, 40),
};
if (!(scoreBands.strongMin > scoreBands.satisfactoryMin && scoreBands.satisfactoryMin > scoreBands.remedialBelow)) {
  throw new Error('Score thresholds must satisfy LEVEL_STRONG_MIN > LEVEL_SATISFACTORY_MIN > LEVEL_REMEDIAL_BELOW.');
}

export const LEVEL_LABELS = {
  strong: 'Strong performance',
  satisfactory: 'Satisfactory',
  needs_improvement: 'Needs improvement',
  remedial: 'Remedial learning recommended',
};

export const analyticsConfig = {
  ...scoreBands,
  // A topic must appear in at least this many assessments before we label it.
  // One bad day should never label a student.
  minAssessments: num(process.env.MIN_ASSESSMENTS_FOR_CATEGORY, 2),
  bands: scoreBands,
};

// At-risk alerts for teachers (Milestone 8a). A student is "at risk" in a subject if ANY rule matches.
export const atRiskConfig = {
  // Overall % in the subject below the "weak" (fail) line. Needs minAssessments assessments, like topic labels.
  lowScoreBelow: num(process.env.AT_RISK_LOW_SCORE, scoreBands.remedialBelow),
  // Latest assessment % is this many points (or more) below the average of the earlier ones.
  fallingDrop: num(process.env.AT_RISK_FALLING_DROP, 15),
  // Attendance % in the subject below this. Only checked once enough classes have been marked.
  attendanceBelow: num(process.env.AT_RISK_ATTENDANCE, 75),
  minAttendanceSessions: num(process.env.AT_RISK_MIN_SESSIONS, 3),
  // This many missed assignments (or more) in the subject.
  missedAssignments: num(process.env.AT_RISK_MISSED_ASSIGNMENTS, 2),
  // Severity points per reason; the list is sorted by the total (highest first).
  weights: { low_score: 3, low_attendance: 3, falling_trend: 2, missed_assignments: 2 },
};

// Attendance: "today" is worked out in the institution's time zone, so a teacher can't mark a future day.
export const attendanceConfig = {
  timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};

// Report card grade scale (provisional, 10-point style). The first row whose min the average reaches wins.
// The fail line (C → F) is the same as the "weak" colour band.
export const gradeScale = [
  { min: 90, grade: 'O', remark: 'Outstanding work. Keep it up.' },
  { min: 80, grade: 'A+', remark: 'Excellent understanding of the subject.' },
  { min: 70, grade: 'A', remark: 'Very good. A little more practice on weaker topics.' },
  { min: 60, grade: 'B+', remark: 'Good. Regular revision will lift the score.' },
  { min: 50, grade: 'B', remark: 'Satisfactory. Focus on the topics listed below.' },
  { min: scoreBands.remedialBelow, grade: 'C', remark: 'Pass. Needs steady practice; ask for help early.' },
  { min: 0, grade: 'F', remark: 'Needs additional support. Please meet the subject teacher.' },
];

export function gradeFor(percentage, scale = gradeScale) {
  if (percentage === null || percentage === undefined) return { grade: '—', remark: 'No marks recorded yet.' };
  return scale.find((g) => percentage >= g.min) || scale[scale.length - 1];
}

// 'strong' | 'satisfactory' | 'needs_improvement' | 'remedial' | null (no data)
export function scoreBand(percentage, bands = scoreBands) {
  if (percentage === null || percentage === undefined || Number.isNaN(Number(percentage))) return null;
  const n = Number(percentage);
  if (n >= bands.strongMin) return 'strong';
  if (n >= bands.satisfactoryMin) return 'satisfactory';
  if (n >= bands.remedialBelow) return 'needs_improvement';
  return 'remedial';
}
