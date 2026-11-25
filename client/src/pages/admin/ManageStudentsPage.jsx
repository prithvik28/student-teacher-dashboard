import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import TextField from '../../components/ui/TextField.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { useApi } from '../../hooks/useApi.js';
import { apiRequest } from '../../api/client.js';

const EMPTY = { name: '', rollNumber: '', classId: '' };

// Shows a new initial password ONCE, with a copy button. The admin passes it to the student privately.
function TempPasswordNotice({ notice, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!notice) return null;
  return (
    <Alert tone="success">
      <p><strong>{notice.title}</strong></p>
      <p>
        Login ID for {notice.student.name}: <code data-testid="login-id">{notice.student.email}</code>. Initial password:{' '}
        <code className="temp-password" data-testid="temp-password">{notice.password}</code>{' '}
        <button type="button" className="btn btn--secondary btn--small"
          onClick={async () => { try { await navigator.clipboard.writeText(notice.password); setCopied(true); } catch { setCopied(false); } }}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </p>
      <p className="small">The password is shown only now. Give it to the student privately. They can keep it or change it later in Settings. The login ID is for signing in only; it is not a real mailbox.</p>
      <button type="button" className="btn btn--secondary btn--small" onClick={onClose}>Done</button>
    </Alert>
  );
}

export default function ManageStudentsPage() {
  const [filters, setFilters] = useState({ classId: '', status: '', q: '' });
  const [search, setSearch] = useState('');
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  const classes = useApi('/admin/classes');
  const students = useApi(`/admin/students${qs ? `?${qs}` : ''}`);

  const [form, setForm] = useState(EMPTY);
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(null); // id of the row being changed, or 'create'
  const [notice, setNotice] = useState(null);
  const [rowError, setRowError] = useState('');

  const classList = classes.data?.classes || [];
  const list = students.data?.students || [];

  const onFormChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setFormErrors((er) => ({ ...er, [e.target.name]: undefined }));
  };

  async function addStudent(e) {
    e.preventDefault();
    setFormError('');
    const found = {};
    if (form.name.trim().length < 2) found.name = 'Enter the full name.';
    if (!form.rollNumber.trim()) found.rollNumber = 'Enter a roll number.';
    if (!form.classId) found.classId = 'Choose a section.';
    setFormErrors(found);
    if (Object.keys(found).length) return;
    setBusy('create');
    try {
      const data = await apiRequest('/admin/students', { method: 'POST', body: { ...form, name: form.name.trim(), rollNumber: form.rollNumber.trim() } });
      setNotice({ title: 'Student added.', student: data.student, password: data.tempPassword });
      setForm(EMPTY);
      students.reload();
      classes.reload();
    } catch (err) {
      setFormErrors(err.fields || {});
      setFormError(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleStatus(s) {
    const next = s.status === 'active' ? 'disabled' : 'active';
    if (next === 'disabled' && !window.confirm(`Disable ${s.name}? They will be signed out and cannot sign in until you enable them again. Their marks are kept.`)) return;
    setRowError('');
    setBusy(s.id);
    try {
      await apiRequest(`/admin/students/${s.id}/status`, { method: 'PATCH', body: { status: next } });
      students.reload();
    } catch (err) {
      setRowError(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function resetPassword(s) {
    if (!window.confirm(`Reset the password for ${s.name}? Their old password stops working and they are signed out.`)) return;
    setRowError('');
    setBusy(s.id);
    try {
      const data = await apiRequest(`/admin/students/${s.id}/reset-password`, { method: 'POST' });
      setNotice({ title: 'Password reset.', student: data.student, password: data.tempPassword });
      students.reload();
    } catch (err) {
      setRowError(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader title="Manage students" description="Add students, disable or enable accounts, and reset passwords." />

      <TempPasswordNotice notice={notice} onClose={() => setNotice(null)} />

      <Card title="Add a student">
        <form onSubmit={addStudent} noValidate aria-busy={busy === 'create'} className="admin-form">
          <TextField label="Full name" name="name" value={form.name} onChange={onFormChange} error={formErrors.name} />
          <TextField label="Roll number" name="rollNumber" placeholder="e.g. A44" value={form.rollNumber} onChange={onFormChange} error={formErrors.rollNumber} />
          <div className="field">
            <label htmlFor="new-student-class">Section</label>
            <select id="new-student-class" name="classId" value={form.classId} onChange={onFormChange} aria-invalid={formErrors.classId ? 'true' : 'false'}>
              <option value="">Choose…</option>
              {classList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {formErrors.classId && <p className="field__error">{formErrors.classId}</p>}
          </div>
          <p className="muted small">The student ID, login ID (e.g. rahulsharma256@bmspc.ac.in) and a random password are created automatically.</p>
          <div className="actions">
            <button type="submit" className="btn btn--primary" disabled={busy === 'create'}>{busy === 'create' ? 'Adding…' : 'Add student'}</button>
          </div>
        </form>
        {formError && <Alert tone="error">{formError}</Alert>}
      </Card>

      <Card title="Students">
        <form className="actions" onSubmit={(e) => { e.preventDefault(); setFilters((f) => ({ ...f, q: search.trim() })); }}>
          <label className="visually-hidden" htmlFor="filter-section">Filter by section</label>
          <select id="filter-section" value={filters.classId} onChange={(e) => setFilters((f) => ({ ...f, classId: e.target.value }))}>
            <option value="">All sections</option>
            {classList.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.students})</option>)}
          </select>
          <label className="visually-hidden" htmlFor="filter-status">Filter by status</label>
          <select id="filter-status" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">Active and disabled</option>
            <option value="active">Active only</option>
            <option value="disabled">Disabled only</option>
          </select>
          <label className="visually-hidden" htmlFor="filter-q">Search students</label>
          <input id="filter-q" className="input-small input-search" type="search" placeholder="Name, login ID or roll no." value={search} onChange={(e) => setSearch(e.target.value)} />
          <button type="submit" className="btn btn--secondary btn--small">Search</button>
        </form>

        {rowError && <Alert tone="error">{rowError}</Alert>}
        {students.loading && <p role="status">Loading…</p>}
        {students.error && <Alert tone="error">{students.error}</Alert>}
        {students.data && list.length === 0 && <EmptyState message="No students match." hint="Try another section or search." />}
        {list.length > 0 && (
          <>
            <p className="muted small">{list.length} student{list.length === 1 ? '' : 's'}</p>
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <thead>
                  <tr><th scope="col">Student ID</th><th scope="col">Roll no.</th><th scope="col">Name</th><th scope="col">Login ID</th><th scope="col">Section</th><th scope="col">Status</th><th scope="col">Actions</th></tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id} className={s.status === 'disabled' ? 'row--disabled' : undefined}>
                      <td>{s.studentId}</td>
                      <td>{s.rollNumber}</td>
                      <td>{s.name}</td>
                      <td className="small">{s.email}</td>
                      <td>{s.className}</td>
                      <td>
                        <span className={`status-pill status-pill--${s.status}`}>{s.status === 'active' ? 'Active' : 'Disabled'}</span>
                        {s.mustChangePassword && <span className="muted small"> · must set password</span>}
                      </td>
                      <td>
                        <span className="row-actions">
                          <button type="button" className="btn btn--secondary btn--small" disabled={busy === s.id} onClick={() => resetPassword(s)}
                            aria-label={`Reset password for ${s.name}`}>Reset password</button>
                          <button type="button" className="btn btn--secondary btn--small" disabled={busy === s.id} onClick={() => toggleStatus(s)}
                            aria-label={`${s.status === 'active' ? 'Disable' : 'Enable'} ${s.name}`}>{s.status === 'active' ? 'Disable' : 'Enable'}</button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
