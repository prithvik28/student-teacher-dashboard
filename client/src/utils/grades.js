// Same grade scale as the server (server/src/config/analytics.js → gradeScale).
export const GRADE_SCALE = [
  { min: 90, grade: 'O', remark: 'Outstanding work. Keep it up.' },
  { min: 80, grade: 'A+', remark: 'Excellent understanding of the subject.' },
  { min: 70, grade: 'A', remark: 'Very good. A little more practice on weaker topics.' },
  { min: 60, grade: 'B+', remark: 'Good. Regular revision will lift the score.' },
  { min: 50, grade: 'B', remark: 'Satisfactory. Focus on the topics listed below.' },
  { min: 40, grade: 'C', remark: 'Pass. Needs steady practice; ask for help early.' },
  { min: 0, grade: 'F', remark: 'Needs additional support. Please meet the subject teacher.' },
];

export function gradeFor(pct) {
  if (pct === null || pct === undefined) return { grade: '—', remark: 'No marks recorded yet.' };
  return GRADE_SCALE.find((g) => pct >= g.min) || GRADE_SCALE[GRADE_SCALE.length - 1];
}
