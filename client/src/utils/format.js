// Dates are stored as midnight UTC, so we format in UTC to avoid showing the previous day.
export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function formatPct(value) {
  return value === null || value === undefined ? '—' : `${value}%`;
}

export const ASSESSMENT_TYPES = [
  { value: 'quiz', label: 'Quiz' },
  { value: 'unit_test', label: 'Unit test' },
  { value: 'midterm', label: 'Midterm' },
  { value: 'final', label: 'Final exam' },
  { value: 'practical', label: 'Practical' },
  { value: 'other', label: 'Other' },
];
