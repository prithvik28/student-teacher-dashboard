import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Icon from '../../components/ui/Icon.jsx';
import ClassSubjectPicker from '../../components/ClassSubjectPicker.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { apiRequest } from '../../api/client.js';
import { formatDateTime } from '../../utils/format.js';

// Students read their classes' announcements; teachers post to a class they teach (students are notified).
export default function AnnouncementsPage() {
  const { user } = useAuth();
  const isTeacher = user.role === 'teacher';
  const { data, error, loading, reload } = useApi('/announcements');
  const [pair, setPair] = useState(null);
  const [form, setForm] = useState({ title: '', body: '' });
  const [msg, setMsg] = useState({ tone: '', text: '', fields: {} });
  const [saving, setSaving] = useState(false);

  async function post(e) {
    e.preventDefault();
    if (!pair) return setMsg({ tone: 'error', text: 'Choose a class and subject first.', fields: {} });
    setSaving(true);
    setMsg({ tone: '', text: '', fields: {} });
    try {
      await apiRequest('/announcements', { method: 'POST', body: { classId: pair.classId, subjectId: pair.subjectId, title: form.title.trim(), body: form.body.trim() } });
      setForm({ title: '', body: '' });
      setMsg({ tone: 'success', text: `Posted to ${pair.className}. Students have been notified.`, fields: {} });
      reload();
    } catch (err) {
      setMsg({ tone: 'error', text: err.message, fields: err.fields || {} });
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this announcement?')) return;
    try {
      await apiRequest(`/announcements/${id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setMsg({ tone: 'error', text: err.message, fields: {} });
    }
  }

  return (
    <>
      <PageHeader eyebrow="Announcements" title={isTeacher ? 'Class announcements' : 'Announcements'}
        description={isTeacher ? 'Share news, test dates and reminders with a class. Every student in it gets a notification.' : 'News, test dates and reminders from your teachers.'} />

      {isTeacher && (
        <Card title="New announcement" icon="megaphone" tone="lav">
          <form onSubmit={post} noValidate>
            <ClassSubjectPicker value={pair} onChange={setPair} />
            <div className="field">
              <label htmlFor="ann-title">Title</label>
              <input id="ann-title" type="text" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-invalid={msg.fields.title ? 'true' : 'false'} />
              {msg.fields.title && <p className="field__error">{msg.fields.title}</p>}
            </div>
            <div className="field">
              <label htmlFor="ann-body">Message</label>
              <textarea id="ann-body" rows={4} maxLength={3000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </div>
            <Button type="submit" disabled={saving}><Icon name="send" /> {saving ? 'Posting…' : 'Post announcement'}</Button>
          </form>
        </Card>
      )}
      {msg.text && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <Card title={isTeacher ? 'My announcements' : 'Latest'} icon="bell" className="card--wide">
        {loading && !data && <p role="status">Loading…</p>}
        {error && <Alert tone="error">{error}</Alert>}
        {data && data.items.length === 0 && <EmptyState message="No announcements yet." />}
        {data?.items.length > 0 && (
          <ul className="item-list">
            {data.items.map((a) => (
              <li key={a.id}>
                <span className="item-list__icon chip tone-lav"><Icon name="megaphone" /></span>
                <span className="item-list__body">
                  <p className="item-list__title">{a.title}</p>
                  {a.body && <p className="preserve-lines" style={{ margin: '0.25rem 0' }}>{a.body}</p>}
                  <p className="item-list__meta">{a.subjectName} · {a.className}{!isTeacher && a.teacherName ? ` · ${a.teacherName}` : ''} · {formatDateTime(a.createdAt)}</p>
                </span>
                {isTeacher && <button type="button" className="btn btn--danger btn--small" onClick={() => remove(a.id)}>Delete</button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
