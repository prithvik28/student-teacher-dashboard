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

// Due dates have a time, so show them in the user's own time zone (e.g. IST).
export function formatDateTime(value) {
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// <input type="datetime-local"> wants "YYYY-MM-DDTHH:mm" in LOCAL time.
export function toLocalInput(value) {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

// "in 3 days", "in 5 hours", "2 days ago"
export function relativeDue(value, now = new Date()) {
  const ms = new Date(value) - now;
  const abs = Math.abs(ms);
  const hours = Math.round(abs / 3600000);
  const text = hours < 24 ? `${hours} hour${hours === 1 ? '' : 's'}` : `${Math.round(hours / 24)} day${Math.round(hours / 24) === 1 ? '' : 's'}`;
  return ms >= 0 ? `in ${text}` : `${text} ago`;
}

// Today's date as "YYYY-MM-DD" in the user's own time zone (for <input type="date">).
export function todayInput(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
