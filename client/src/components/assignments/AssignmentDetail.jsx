import { useState } from 'react';
import Button from '../ui/Button.jsx';
import Alert from '../ui/Alert.jsx';
import AssignmentStatusBadge from '../ui/AssignmentStatusBadge.jsx';
import AssignmentForm from './AssignmentForm.jsx';
import { apiRequest } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime } from '../../utils/format.js';

// Marks + written feedback for one submission (teacher).
function EvaluateRow({ assignmentId, student, maxMarks, onSaved }) {
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState(student.marks ?? '');
  const [feedback, setFeedback] = useState(student.feedback || '');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  if (!student.submittedAt) return '—';
  if (!open) {
    return (
      <span className="row-actions">
        {student.evaluatedAt && <span className="chip tone-mint">{student.marks !== null ? `${student.marks}${maxMarks ? `/${maxMarks}` : ''}` : 'Reviewed'}</span>}
        <button type="button" className="btn btn--secondary btn--small" onClick={() => setOpen(true)}>{student.evaluatedAt ? 'Edit feedback' : 'Evaluate'}</button>
      </span>
    );
  }
  async function save() {
    setSaving(true);
    setErr('');
    try {
      const m = marks === '' ? null : Number(marks);
      await apiRequest(`/assignments/${assignmentId}/submissions/${student.id}/evaluate`, { method: 'PUT', body: { marks: m, feedback: feedback.trim() } });
      setOpen(false);
      onSaved();
    } catch (e) {
      setErr(e.fields?.marks || e.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="stack" style={{ gap: '0.5rem', minWidth: 240 }}>
      <label className="small">Marks{maxMarks ? ` (out of ${maxMarks})` : ' (optional)'}
        <input className="input-small" type="number" min={0} max={maxMarks || 1000} value={marks} onChange={(e) => setMarks(e.target.value)} style={{ marginLeft: 8 }} />
      </label>
      <textarea aria-label={`Feedback for ${student.name}`} rows={3} maxLength={2000} value={feedback} placeholder="What went well, and one thing to improve" onChange={(e) => setFeedback(e.target.value)} />
      {err && <p className="field__error">{err}</p>}
      <span className="row-actions">
        <button type="button" className="btn btn--success btn--small" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save feedback'}</button>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setOpen(false)}>Cancel</button>
      </span>
    </div>
  );
}

// Teacher view of one assignment: actions (publish / close / edit / delete) + who has submitted.
export default function AssignmentDetail({ id, onBack, onChanged }) {
  const { data, error, loading, reload } = useApi(`/assignments/${id}/submissions`);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <p role="status">Loading…</p>;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return null;
  const { assignment: a, students } = data;

  async function act(path, method, confirmText, done) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiRequest(path, { method });
      setMessage({ tone: 'success', text: done });
      onChanged();
      if (method === 'DELETE') return onBack();
      reload();
    } catch (err) {
      setMessage({ tone: 'error', text: err.fields?.dueAt || err.message });
    } finally {
      setBusy(false);
    }
  }

  const counts = students.reduce((acc, s) => ({ ...acc, [s.status]: (acc[s.status] || 0) + 1 }), {});

  return (
    <div className="stack">
      <div><Button variant="secondary" onClick={onBack}>← Back to assignments</Button></div>
      <h2>{a.title} <AssignmentStatusBadge status={a.status} />{a.kind === 'remedial' && <> <span className="chip tone-peach">Remedial · {a.topicName}</span></>}</h2>
      <p>Due <strong>{formatDateTime(a.dueAt)}</strong>{a.maxMarks ? <span className="muted"> · out of {a.maxMarks} marks</span> : null}</p>
      {a.instructions && <p className="preserve-lines">{a.instructions}</p>}

      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      {editing ? (
        <AssignmentForm
          initial={a}
          submitLabel="Save changes"
          onCancel={() => setEditing(false)}
          onSubmit={async ({ title, instructions, dueAt }) => {
            await apiRequest(`/assignments/${id}`, { method: 'PATCH', body: { title, instructions, dueAt } });
            setEditing(false);
            setMessage({ tone: 'success', text: 'Changes saved.' });
            onChanged();
            reload();
          }}
        />
      ) : (
        <div className="actions">
          {a.status !== 'closed' && <Button variant="secondary" onClick={() => setEditing(true)} disabled={busy}>Edit</Button>}
          {a.status === 'draft' && (
            <Button onClick={() => act(`/assignments/${id}/publish`, 'POST', 'Publish this assignment? Students in the class will see it.', 'Published. Students can now see it.')} disabled={busy}>Publish</Button>
          )}
          {a.status === 'published' && (
            <Button onClick={() => act(`/assignments/${id}/close`, 'POST', 'Close this assignment? Students will no longer be able to submit.', 'Closed. No more submissions.')} disabled={busy}>Close submissions</Button>
          )}
          {a.status === 'draft' && (
            <Button variant="secondary" onClick={() => act(`/assignments/${id}`, 'DELETE', 'Delete this draft? This cannot be undone.', 'Draft deleted.')} disabled={busy}>Delete draft</Button>
          )}
        </div>
      )}

      <h3>Submissions</h3>
      {a.status === 'draft' ? (
        <p className="muted">Students can't see drafts. Publish it to start collecting submissions.</p>
      ) : (
        <>
          <p className="muted">
            {(counts.submitted || 0) + (counts.submitted_late || 0)} of {students.length} submitted
            {counts.submitted_late ? ` · ${counts.submitted_late} late` : ''}
            {counts.missed ? ` · ${counts.missed} missed` : ''}
          </p>
          <div className="table-scroll" tabIndex={0}>
          <table className="table">
            <thead><tr><th scope="col">Roll</th><th scope="col">Student</th><th scope="col">Status</th><th scope="col">Submitted</th><th scope="col">Note / link</th><th scope="col">Feedback</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td>{s.rollNumber}</td>
                  <td>{s.name}</td>
                  <td><AssignmentStatusBadge status={s.status} /></td>
                  <td>{s.submittedAt ? formatDateTime(s.submittedAt) : '—'}</td>
                  <td>
                    {s.note && <span className="preserve-lines">{s.note}</span>}
                    {s.link && <> {' '}<a href={s.link} target="_blank" rel="noopener noreferrer">Open link</a></>}
                    {!s.note && !s.link && '—'}
                  </td>
                  <td><EvaluateRow assignmentId={id} student={s} maxMarks={a.maxMarks} onSaved={reload} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
    </div>
  );
}
