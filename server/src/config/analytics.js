// Thresholds that turn a topic percentage into a category.
// These are PROVISIONAL defaults: the institution should confirm them. Change them in server/.env.
const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : d);

// Colour bands for EVERY mark / percentage shown in the app (marks, analytics, charts, attendance).
//   Good    (green) >= goodMin
//   Average (amber) weakBelow .. goodMin
//   Weak    (red)   <  weakBelow
// The React app uses the same numbers in client/src/utils/scoreBand.js (a client test checks they match).
export const scoreBands = {
  goodMin: num(process.env.SCORE_GOOD_MIN, 75),
  weakBelow: num(process.env.SCORE_WEAK_BELOW, 40),
};

export const analyticsConfig = {
  strongMin: num(process.env.THRESHOLD_STRONG, 75), // >= 75%  -> Strong
  improvementMin: num(process.env.THRESHOLD_IMPROVEMENT, 50), // 50–74% -> Needs improvement, below -> Needs support
  // A topic must appear in at least this many assessments before we label it.
  // One bad day should never label a student.
  minAssessments: num(process.env.MIN_ASSESSMENTS_FOR_CATEGORY, 2),
  bands: scoreBands,
};

// At-risk alerts for teachers (Milestone 8a). A student is "at risk" in a subject if ANY rule matches.
export const atRiskConfig = {
  // Overall % in the subject below the "weak" (fail) line. Needs minAssessments assessments, like topic labels.
  lowScoreBelow: num(process.env.AT_RISK_LOW_SCORE, scoreBands.weakBelow),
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
  { min: scoreBands.weakBelow, grade: 'C', remark: 'Pass. Needs steady practice; ask for help early.' },
  { min: 0, grade: 'F', remark: 'Needs additional support. Please meet the subject teacher.' },
];

export function gradeFor(percentage, scale = gradeScale) {
  if (percentage === null || percentage === undefined) return { grade: '—', remark: 'No marks recorded yet.' };
  return scale.find((g) => percentage >= g.min) || scale[scale.length - 1];
}

// 'good' | 'average' | 'weak' | null (no data). Same rule as the client helper.
export function scoreBand(percentage, bands = scoreBands) {
  if (percentage === null || percentage === undefined || Number.isNaN(Number(percentage))) return null;
  if (percentage >= bands.goodMin) return 'good';
  if (percentage >= bands.weakBelow) return 'average';
  return 'weak';
}
