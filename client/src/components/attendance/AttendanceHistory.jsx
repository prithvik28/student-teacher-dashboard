import { useMemo, useState } from 'react';
import Card from '../ui/Card.jsx';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { useApi } from '../../hooks/useApi.js';

// Date-wise attendance for the signed-in student (GET /attendance/me/history).
// Reads the same registers as the summary above; nothing is recalculated here.
const STATUS = {
  present: { label: 'Present', tone: 'tone-mint' },
  late: { label: 'Late', tone: 'tone-peach' },
  absent: { label: 'Absent', tone: 'tone-rose' },
};
const PAGE = 30;

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "2026-10-05" -> "Mon, 5 Oct 2026". Built from the stored day itself, so the browser's time zone can never shift it.
export function formatDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}
// "2026-10" -> "October 2026"
export function formatMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export default function AttendanceHistory() {
  const [subjectId, setSubjectId] = useState('');
  const [month, setMonth] = useState('');
  const [date, setDate] = useState('');
  const [shown, setShown] = useState(PAGE);

  const path = useMemo(() => {
    const qs = new URLSearchParams();
    if (subjectId) qs.set('subjectId', subjectId);
    if (date) qs.set('date', date);
    else if (month) qs.set('month', month);
    const s = qs.toString();
    return `/attendance/me/history${s ? `?${s}` : ''}`;
  }, [subjectId, month, date]);
  const { data, error, loading } = useApi(path);
  // Filter options come from the first (unfiltered) answer and stay put while filtering.
  const [options, setOptions] = useState(null);
  if (data && !options) setOptions({ subjects: data.subjects, months: data.months });

  const records = data?.records || [];
  const filtered = Boolean(subjectId || month || date);
  const reset = (fn) => (e) => { fn(e.target.value); setShown(PAGE); };

  return (
    <Card title="Attendance History">
      <p className="muted">Every class your teachers recorded, newest first.</p>
      <div className="filters filters--inline" role="group" aria-label="Filter attendance history">
        <div className="field">
          <label htmlFor="history-subject">Subject</label>
          <select id="history-subject" value={subjectId} onChange={reset(setSubjectId)}>
            <option value="">All subjects</option>
            {(options?.subjects || []).map((s) => <option key={s.subjectId} value={s.subjectId}>{s.subjectName}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="history-month">Month</label>
          <select id="history-month" value={month} onChange={(e) => { setDate(''); reset(setMonth)(e); }}>
            <option value="">All months</option>
            {(options?.months || []).map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="history-date">Date</label>
          <input id="history-date" type="date" value={date} onChange={(e) => { setMonth(''); reset(setDate)(e); }} />
        </div>
        {filtered && (
          <Button variant="secondary" onClick={() => { setSubjectId(''); setMonth(''); setDate(''); setShown(PAGE); }}>Clear filters</Button>
        )}
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {loading && !data && <p role="status">Loading…</p>}
      {data && (
        <>
          <p className="muted" role="status" aria-live="polite">
            {records.length === 1 ? '1 class' : `${records.length} classes`}{filtered ? ' match your filters' : ' recorded'}.
          </p>
          {records.length === 0 ? (
            <EmptyState message={filtered ? 'No attendance recorded for these filters.' : 'No attendance recorded yet.'} />
          ) : (
            <>
              <div className="table-scroll" tabIndex={0}>
                <table className="table history-table">
                  <caption className="sr-only">Attendance history, newest first</caption>
                  <thead><tr><th scope="col">Date</th><th scope="col">Subject</th><th scope="col">Status</th></tr></thead>
                  <tbody>
                    {records.slice(0, shown).map((r) => {
                      const st = STATUS[r.status];
                      return (
                        <tr key={r.id}>
                          <td><time dateTime={r.date}>{formatDay(r.date)}</time></td>
                          <td>{r.subjectName}</td>
                          <td><span className={`chip ${st.tone}`}>{st.label}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {shown < records.length && (
                <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
                  Show more ({records.length - shown} left)
                </Button>
              )}
            </>
          )}
        </>
      )}
    </Card>
  );
}
