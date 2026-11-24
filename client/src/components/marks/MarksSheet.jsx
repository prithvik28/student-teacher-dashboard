import { useEffect, useState } from 'react';
import Button from '../ui/Button.jsx';
import Alert from '../ui/Alert.jsx';
import { apiRequest } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { formatDate } from '../../utils/format.js';
import Score from '../ui/Score.jsx';
import { scoreBand } from '../../utils/scoreBand.js';
import ScoreLegend from '../ScoreLegend.jsx';

// Turns saved results into editable form state: { studentId: { absent, scores: { topicId: "8" } } }
function toEntries(students) {
  const entries = {};
  for (const s of students) {
    const scores = {};
    for (const ts of s.result?.topicScores || []) scores[ts.topicId] = String(ts.obtained);
    entries[s.id] = { absent: Boolean(s.result?.absent), scores };
  }
  return entries;
}

// Checks one row. Returns { status: 'empty' | 'absent' | 'complete' | 'error', message }
function checkRow(entry, topics) {
  if (entry.absent) return { status: 'absent' };
  const filled = topics.filter((t) => (entry.scores[t.topic] ?? '') !== '');
  if (filled.length === 0) return { status: 'empty' };
  for (const t of topics) {
    const raw = entry.scores[t.topic] ?? '';
    if (raw === '') return { status: 'error', message: `Enter marks for ${t.name}, or tick Absent.` };
    const n = Number(raw);
    if (!Number.isFinite(n)) return { status: 'error', message: `${t.name}: enter a number.` };
    if (n < 0) return { status: 'error', message: `${t.name}: marks cannot be negative.` };
    if (n > t.maxMarks) return { status: 'error', message: `${t.name}: cannot be more than ${t.maxMarks}.` };
  }
  return { status: 'complete' };
}

// Band of one mark cell (obtained ÷ max), for a coloured edge on the input. The row total shows the word too.
function cellBand(raw, max) {
  if (raw === undefined || raw === '' || !Number.isFinite(Number(raw)) || Number(raw) > max || Number(raw) < 0) return null;
  return scoreBand((Number(raw) / max) * 100);
}

export default function MarksSheet({ assessmentId, onBack }) {
  const { data, error, loading, reload } = useApi(`/assessments/${assessmentId}`);
  const [entries, setEntries] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [message, setMessage] = useState(null); // { tone, text }
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setEntries(toEntries(data.students));
  }, [data]);

  if (loading && !data) return <p role="status">Loading marks sheet…</p>;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return null;

  const { assessment, students } = data;
  const topics = assessment.topics;

  const update = (studentId, change) =>
    setEntries((e) => ({ ...e, [studentId]: { ...e[studentId], ...change } }));
  const setScore = (studentId, topicId, value) =>
    setEntries((e) => ({ ...e, [studentId]: { ...e[studentId], scores: { ...e[studentId].scores, [topicId]: value } } }));

  const rowTotal = (entry) =>
    entry?.absent ? null : topics.reduce((sum, t) => sum + (Number(entry?.scores[t.topic]) || 0), 0);

  async function handleSave() {
    setMessage(null);
    const errs = {};
    const rows = [];
    for (const s of students) {
      const entry = entries[s.id];
      const check = checkRow(entry, topics);
      if (check.status === 'error') errs[s.id] = check.message;
      if (check.status === 'absent') rows.push({ studentId: s.id, absent: true, topicScores: [] });
      if (check.status === 'complete') {
        rows.push({ studentId: s.id, absent: false, topicScores: topics.map((t) => ({ topicId: t.topic, obtained: Number(entry.scores[t.topic]) })) });
      }
    }
    setRowErrors(errs);
    if (Object.keys(errs).length) return setMessage({ tone: 'error', text: 'Please fix the highlighted rows. Nothing was saved.' });
    if (rows.length === 0) return setMessage({ tone: 'error', text: 'Enter marks for at least one student.' });

    setSaving(true);
    try {
      const result = await apiRequest(`/assessments/${assessmentId}/results`, { method: 'PUT', body: { results: rows } });
      setMessage({ tone: 'success', text: `Saved. ${result.saved} changed, ${result.unchanged} unchanged.` });
      reload();
    } catch (err) {
      // Map server field errors ("results.2.topicScores") back to the right student row.
      const mapped = {};
      for (const [key, msg] of Object.entries(err.fields || {})) {
        const index = Number(key.split('.')[1]);
        if (rows[index]) mapped[rows[index].studentId] = msg;
      }
      setRowErrors(mapped);
      setMessage({ tone: 'error', text: `${err.message} Nothing was saved.` });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <div>
        <Button variant="secondary" onClick={onBack}>← Back to assessments</Button>
      </div>
      <h2>{assessment.title} <span className="muted">· {formatDate(assessment.date)} · out of {assessment.totalMax}</span></h2>
      <p className="muted small">Leave a row blank to skip it. Tick Absent if the student did not sit the assessment (absent is not the same as 0).</p>

      <div className="table-scroll" tabIndex={0}>
        <table className="table marks-table">
          <thead>
            <tr>
              <th scope="col">Roll</th>
              <th scope="col">Student</th>
              {topics.map((t) => <th scope="col" key={t.topic}>{t.name} <span className="muted">/{t.maxMarks}</span></th>)}
              <th scope="col">Absent</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const entry = entries[s.id] || { absent: false, scores: {} };
              const err = rowErrors[s.id];
              return (
                <tr key={s.id} className={err ? 'row--error' : undefined}>
                  <td>{s.rollNumber}</td>
                  <td>
                    {s.name}
                    {s.status === 'disabled' && <span className="muted small"> (disabled)</span>}
                    {err && <p className="field__error" role="alert">{err}</p>}
                  </td>
                  {topics.map((t) => (
                    <td key={t.topic}>
                      <input
                        type="number" inputMode="decimal" min="0" max={t.maxMarks} step="0.5"
                        className={`input-small${cellBand(entry.scores[t.topic], t.maxMarks) ? ` input--${cellBand(entry.scores[t.topic], t.maxMarks)}` : ''}`}
                        aria-label={`${s.name}, ${t.name}, out of ${t.maxMarks}`}
                        aria-invalid={err ? 'true' : 'false'}
                        disabled={entry.absent}
                        value={entry.scores[t.topic] ?? ''}
                        onChange={(e) => setScore(s.id, t.topic, e.target.value)}
                      />
                    </td>
                  ))}
                  <td>
                    <input type="checkbox" aria-label={`${s.name} absent`} checked={entry.absent}
                      onChange={(e) => update(s.id, { absent: e.target.checked })} />
                  </td>
                  <td>
                    {entry.absent ? 'Absent' : checkRow(entry, topics).status === 'complete'
                      ? <Score value={Math.round((rowTotal(entry) / assessment.totalMax) * 1000) / 10}>{rowTotal(entry)}</Score>
                      : rowTotal(entry)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ScoreLegend />
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <div className="actions">
        <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save marks'}</Button>
      </div>
    </div>
  );
}
