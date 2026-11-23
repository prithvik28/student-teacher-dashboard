import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Score from '../../components/ui/Score.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import ClassSubjectPicker from '../../components/ClassSubjectPicker.jsx';
import { useApi } from '../../hooks/useApi.js';
import { apiRequest } from '../../api/client.js';
import { formatDate, todayInput } from '../../utils/format.js';

const STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late' },
  { value: 'absent', label: 'Absent' },
];

export default function AttendancePage() {
  const [pair, setPair] = useState(null);
  const [date, setDate] = useState(todayInput());
  const today = todayInput();
  const base = pair ? `/attendance/classes/${pair.classId}/subjects/${pair.subjectId}` : null;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;
  const register = useApi(base && validDate ? `${base}?date=${date}` : null);
  const summary = useApi(base ? `${base}/summary` : null);
  const [statuses, setStatuses] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  // When a register loads, copy its statuses into editable state (unsaved days arrive as "present").
  useEffect(() => {
    if (register.data) setStatuses(Object.fromEntries(register.data.students.map((s) => [s.id, s.status])));
    setMessage(null);
  }, [register.data]);

  const students = register.data?.students || [];
  const counts = STATUSES.map((st) => [st.label, Object.values(statuses).filter((v) => v === st.value).length]);

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    try {
      const result = await apiRequest(base, { method: 'PUT', body: { date, entries: students.map((s) => ({ studentId: s.id, status: statuses[s.id] || 'present' })) } });
      setMessage({ tone: 'success', text: result.unchanged ? 'No changes to save.' : `Attendance saved for ${formatDate(date)}: ${result.present} present, ${result.late} late, ${result.absent} absent.` });
      register.reload();
      summary.reload();
    } catch (err) {
      setMessage({ tone: 'error', text: err.fields?.date || err.fields?.entries || err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Attendance" description="Mark attendance for one of your sections, then check each student's attendance %." />
      <Card>
        <div className="filters">
          <ClassSubjectPicker value={pair} onChange={setPair} />
          <div className="field">
            <label htmlFor="att-date">Date</label>
            <input id="att-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="input-date" />
          </div>
        </div>
        {!validDate && <Alert tone="error">Choose a valid date that is not in the future.</Alert>}
      </Card>

      {!pair && <EmptyState message="Choose a class and subject to take attendance." />}

      {pair && (
        <Card title={`Register · ${pair.className} · ${pair.subjectName}`}>
          {register.loading && <p role="status">Loading register…</p>}
          {register.error && <Alert tone="error">{register.error}</Alert>}
          {register.data && (
            <>
              <p className="muted small">
                {register.data.saved ? `Saved register for ${formatDate(date)}. Changes replace it.` : `Not saved yet for ${formatDate(date)}. Everyone starts as Present.`}
              </p>
              <div className="actions">
                <Button variant="secondary" onClick={() => setStatuses(Object.fromEntries(students.map((s) => [s.id, 'present'])))}>Mark all present</Button>
                <span className="muted small" aria-live="polite">{counts.map(([l, n]) => `${n} ${l.toLowerCase()}`).join(' · ')}</span>
              </div>
              <div className="table-scroll" tabIndex={0}>
                <table className="table">
                  <thead><tr><th scope="col">Roll</th><th scope="col">Student</th><th scope="col">Status</th></tr></thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id}>
                        <td>{s.rollNumber}</td>
                        <td>{s.name}{s.accountStatus === 'disabled' && <span className="muted small"> (disabled)</span>}</td>
                        <td>
                          <fieldset className="segmented">
                            <legend className="visually-hidden">Attendance for {s.name}</legend>
                            {STATUSES.map((st) => (
                              <label key={st.value} className={`segmented__option segmented__option--${st.value}${statuses[s.id] === st.value ? ' is-checked' : ''}`}>
                                <input type="radio" name={`att-${s.id}`} value={st.value} checked={statuses[s.id] === st.value}
                                  onChange={() => setStatuses((prev) => ({ ...prev, [s.id]: st.value }))} />
                                {st.label}
                              </label>
                            ))}
                          </fieldset>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {message && <Alert tone={message.tone}>{message.text}</Alert>}
              <div className="actions">
                <Button onClick={handleSave} disabled={saving || students.length === 0}>{saving ? 'Saving…' : 'Save attendance'}</Button>
              </div>
            </>
          )}
        </Card>
      )}

      {pair && (
        <Card title="Section summary">
          {summary.loading && <p role="status">Loading summary…</p>}
          {summary.error && <Alert tone="error">{summary.error}</Alert>}
          {summary.data && summary.data.sessions === 0 && <EmptyState message="No attendance saved yet for this class and subject." />}
          {summary.data && summary.data.sessions > 0 && (
            <>
              <p className="muted small">{summary.data.sessions} classes marked{summary.data.lastDate ? `, latest ${formatDate(summary.data.lastDate)}` : ''}. Late counts as attended. Below {summary.data.thresholds.attendanceBelow}% shows up in at-risk alerts.</p>
              <ScoreLegend />
              <div className="table-scroll" tabIndex={0}>
                <table className="table">
                  <thead><tr><th scope="col">Roll</th><th scope="col">Student</th><th scope="col">Attendance</th><th scope="col">Present</th><th scope="col">Late</th><th scope="col">Absent</th></tr></thead>
                  <tbody>
                    {summary.data.students.map((s) => (
                      <tr key={s.id}>
                        <td>{s.rollNumber}</td>
                        <td><Link to={`/teacher/students/${s.id}`}>{s.name}</Link></td>
                        <td><Score value={s.percentage} /></td>
                        <td>{s.present}</td><td>{s.late}</td><td>{s.absent}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      )}
    </>
  );
}
