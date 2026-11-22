import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import TextField from '../../components/ui/TextField.jsx';
import TextArea from '../../components/ui/TextArea.jsx';
import AssignmentStatusBadge from '../../components/ui/AssignmentStatusBadge.jsx';
import { apiRequest } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime, relativeDue } from '../../utils/format.js';
import Icon from '../../components/ui/Icon.jsx';
import Score from '../../components/ui/Score.jsx';

export default function AssignmentDetailPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi(`/assignments/mine/${id}`);
  const [form, setForm] = useState({ note: '', link: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.submission) setForm({ note: data.submission.note, link: data.submission.link });
  }, [data]);

  if (loading && !data) return <p role="status">Loading…</p>;
  if (error) return (<><PageHeader title="Assignment" /><Alert tone="error">{error}</Alert><p><Link to="/student/assignments">Back to assignments</Link></p></>);
  if (!data) return null;
  const { assignment: a, submission, status } = data;
  const late = new Date(a.dueAt) < new Date();

  async function handleSubmit(e) {
    e.preventDefault();
    const found = {};
    if (form.link && !/^https?:\/\/\S+$/i.test(form.link.trim())) found.link = 'Links must start with http:// or https://';
    if (form.note.length > 2000) found.note = 'Note is too long (2000 characters max).';
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const res = await apiRequest(`/assignments/mine/${id}/submission`, { method: 'PUT', body: { note: form.note.trim(), link: form.link.trim() } });
      setMessage({ tone: 'success', text: res.status === 'submitted_late' ? 'Submitted (after the deadline, so it is marked late).' : 'Submitted on time.' });
      reload();
    } catch (err) {
      setErrors(err.fields || {});
      setMessage({ tone: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <p><Link to="/student/assignments">← Back to assignments</Link></p>
      <PageHeader eyebrow={a.kind === 'remedial' ? `Remedial practice · ${a.topicName}` : 'Assignment'} title={a.title} description={`${a.subjectName} · ${a.className}`} />
      {a.kind === 'remedial' && <Alert tone="info">This is extra practice your teacher chose to help you strengthen {a.topicName}. Take your time and ask if anything is unclear.</Alert>}
      <div className="grid grid--2" style={{ marginTop: '1rem' }}>
      <Card title="Details" icon="clipboard">
        <p>Due <strong>{formatDateTime(a.dueAt)}</strong> <span className="muted">({relativeDue(a.dueAt)})</span></p>
        <p>Status: <AssignmentStatusBadge status={status} />{a.maxMarks ? <span className="muted small"> · out of {a.maxMarks} marks</span> : null}</p>
        {a.instructions ? <p className="preserve-lines">{a.instructions}</p> : <p className="muted">No instructions given.</p>}
      </Card>

      <Card title="Your submission" icon="send">
        {submission && <p className="muted">Last submitted {formatDateTime(submission.submittedAt)}.</p>}
        {submission && (submission.note || submission.link) && (
          <div className="ai-answer small">
            {submission.note && <p className="preserve-lines" style={{ margin: 0 }}>{submission.note}</p>}
            {submission.link && <p style={{ margin: submission.note ? '0.4rem 0 0' : 0 }}>Link: <a href={submission.link} target="_blank" rel="noopener noreferrer">{submission.link}</a></p>}
          </div>
        )}
        {submission?.evaluatedAt && (
          <div className="feedback-box" style={{ margin: '0.75rem 0' }}>
            <h3><Icon name="check" /> Teacher feedback</h3>
            {submission.marks !== null && <p style={{ margin: '0 0 0.3rem' }}><strong>Marks: {submission.marks}{a.maxMarks ? ` / ${a.maxMarks}` : ''}</strong>{a.maxMarks ? <> <Score value={Math.round((submission.marks / a.maxMarks) * 1000) / 10} /></> : null}</p>}
            {submission.feedback ? <p className="preserve-lines" style={{ margin: 0 }}>{submission.feedback}</p> : <p className="muted small" style={{ margin: 0 }}>No written comments.</p>}
            <p className="muted small" style={{ margin: '0.3rem 0 0' }}>Reviewed {formatDateTime(submission.evaluatedAt)}</p>
          </div>
        )}
        {!a.open ? (
          <p className="muted">This assignment is closed. Submissions are no longer accepted.</p>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="stack">
            {late && <Alert tone="info">The deadline has passed. You can still submit, but it will be marked late.</Alert>}
            <TextArea label="Note to your teacher (optional)" name="note" value={form.note} maxLength={2000} error={errors.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
            <TextField label="Link to your work (optional)" name="link" type="url" placeholder="https://drive.google.com/…" value={form.link} error={errors.link}
              onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))} />
            {message && <Alert tone={message.tone}>{message.text}</Alert>}
            <div className="actions">
              <Button type="submit" disabled={saving}>{saving ? 'Submitting…' : submission ? 'Update submission' : 'Mark as submitted'}</Button>
            </div>
          </form>
        )}
      </Card>
      </div>
    </>
  );
}
