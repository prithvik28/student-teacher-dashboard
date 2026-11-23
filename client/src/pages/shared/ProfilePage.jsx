import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { useApi } from '../../hooks/useApi.js';
import { apiRequest } from '../../api/client.js';
import { ROLE_LABELS } from '../../config/navigation.js';
import { formatDateTime } from '../../utils/format.js';

const SWITCHES = [
  ['notifyAssignments', 'New assignments', 'When a teacher publishes work for you or your class.'],
  ['notifyDeadlines', 'Deadline reminders', 'A reminder when work is due within 48 hours.'],
  ['notifyMarks', 'Marks updates', 'When new marks are added or changed.'],
  ['notifyAnnouncements', 'Announcements', 'News and reminders from teachers.'],
];

// Only words that start with a letter, so "Admin (demo)" gives "AD", not "A(".
const initials = (name = '') => name.split(/\s+/).map((p) => p.replace(/[^\p{L}]/gu, '')).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

// Profile details (read-only, set by the school), contact + short bio, notification and study preferences, password.
export default function ProfilePage() {
  const { data, error, loading } = useApi('/me/profile');
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState({ tone: '', text: '', fields: {} });
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (data?.profile) setForm(data.profile); }, [data]);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setMsg({ tone: '', text: '', fields: {} });
    try {
      const body = { phone: form.phone, bio: form.bio, preferences: { ...form.preferences, dailyStudyMinutes: Number(form.preferences.dailyStudyMinutes) } };
      if (form.role !== 'student') delete body.preferences.dailyStudyMinutes;
      const res = await apiRequest('/me/profile', { method: 'PATCH', body });
      setForm(res.profile);
      setMsg({ tone: 'success', text: 'Settings saved.', fields: {} });
    } catch (err) {
      setMsg({ tone: 'error', text: err.message, fields: err.fields || {} });
    } finally {
      setSaving(false);
    }
  }

  const setPref = (k, v) => setForm((f) => ({ ...f, preferences: { ...f.preferences, [k]: v } }));

  return (
    <>
      <PageHeader eyebrow="Account" title="Profile & settings" description="Your details, notification preferences and password." />
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {form && (
        <form onSubmit={save} noValidate>
          <div className="grid grid--2">
            <Card title="Profile" icon="user" tone="lav">
              <div className="profile-head" style={{ marginBottom: '1rem' }}>
                <span className="avatar avatar--lg" aria-hidden="true">{initials(form.name)}</span>
                <div>
                  <h2>{form.name}</h2>
                  <span className="chip tone-lav">{ROLE_LABELS[form.role]}</span>
                </div>
              </div>
              <dl className="dl">
                <dt>Email</dt><dd>{form.email}</dd>
                {form.rollNumber && <><dt>Roll number</dt><dd>{form.rollNumber}</dd></>}
                <dt>Member since</dt><dd>{formatDateTime(form.createdAt)}</dd>
              </dl>
              <p className="muted small">Your name and email are managed by the school. Ask the admin to change them.</p>
              <div className="field">
                <label htmlFor="pf-phone">Phone (optional)</label>
                <input id="pf-phone" type="text" inputMode="tel" maxLength={20} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} aria-invalid={msg.fields.phone ? 'true' : 'false'} />
                {msg.fields.phone && <p className="field__error">{msg.fields.phone}</p>}
              </div>
              <div className="field">
                <label htmlFor="pf-bio">About me (optional)</label>
                <textarea id="pf-bio" rows={3} maxLength={300} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
              </div>
            </Card>

            <div className="stack">
              <Card title="Notifications" icon="bell" tone="sky">
                {SWITCHES.map(([key, label, hint]) => (
                  <label key={key} className="switch">
                    <span><strong>{label}</strong><br /><span className="muted small">{hint}</span></span>
                    <input type="checkbox" role="switch" checked={form.preferences[key]} onChange={(e) => setPref(key, e.target.checked)} />
                  </label>
                ))}
                <p className="muted small">Feedback and remedial practice messages always arrive.</p>
              </Card>
              {form.role === 'student' && (
                <Card title="Study preferences" icon="target" tone="mint">
                  <div className="field">
                    <label htmlFor="pf-minutes">Daily study goal (minutes)</label>
                    <input id="pf-minutes" type="number" min={10} max={600} step={5} value={form.preferences.dailyStudyMinutes} onChange={(e) => setPref('dailyStudyMinutes', e.target.value)} />
                  </div>
                </Card>
              )}
              <Card title="Password" icon="key" tone="peach">
                <p className="muted small">{form.passwordChangedAt ? `Last changed ${formatDateTime(form.passwordChangedAt)}.` : 'Use a password you do not use anywhere else.'}</p>
                <Link to="/change-password" className="btn btn--secondary"><Icon name="key" /> Change password</Link>
              </Card>
            </div>
          </div>
          {msg.text && <Alert tone={msg.tone}>{msg.text}</Alert>}
          <div className="actions" style={{ marginTop: '1rem' }}>
            <Button type="submit" disabled={saving}><Icon name="check" /> {saving ? 'Saving…' : 'Save settings'}</Button>
          </div>
        </form>
      )}
    </>
  );
}
