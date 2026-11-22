import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import TextField from '../../components/ui/TextField.jsx';
import BrandMark from '../../components/ui/BrandMark.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { useAuth, homePathFor } from '../../auth/AuthContext.jsx';

// Same rule as the server: 8+ characters with at least one letter and one number.
export function checkNewPassword({ currentPassword, newPassword, confirm }) {
  const e = {};
  if (!currentPassword) e.currentPassword = 'Enter your current password.';
  if (newPassword.length < 8) e.newPassword = 'Use at least 8 characters.';
  else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) e.newPassword = 'Use at least one letter and one number.';
  else if (newPassword === currentPassword) e.newPassword = 'Choose a password different from your current one.';
  if (!e.newPassword && confirm !== newPassword) e.confirm = 'The two new passwords do not match.';
  return e;
}

export default function ChangePasswordPage() {
  const { user, checking, changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  if (checking) return <p className="container" role="status">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  const forced = Boolean(user.mustChangePassword);

  const onChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setServerError('');
    const found = checkNewPassword(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const updated = await changePassword(form.currentPassword, form.newPassword);
      navigate(homePathFor(updated), { replace: true, state: { passwordChanged: true } });
    } catch (err) {
      setErrors(err.fields || {});
      setServerError(err.message);
      setSaving(false);
    }
  }

  return (
    <main className="login login--single">
      <section className="login__form-side">
        <div className="login__card">
          <BrandMark />
          <div className="login__panel">
          <h1 style={{ marginTop: 0 }}>{forced ? 'Choose your own password' : 'Change password'}</h1>
          <p className="muted">
            {forced
              ? 'You signed in with a one-time password. Pick a new one that only you know before continuing.'
              : 'Pick a new password with at least 8 characters, including a letter and a number.'}
          </p>
          <form onSubmit={onSubmit} noValidate aria-busy={saving}>
            <TextField label={forced ? 'One-time password' : 'Current password'} name="currentPassword" type="password" autoComplete="current-password"
              value={form.currentPassword} onChange={onChange} error={errors.currentPassword} disabled={saving} />
            <TextField label="New password" name="newPassword" type="password" autoComplete="new-password"
              value={form.newPassword} onChange={onChange} error={errors.newPassword} disabled={saving} />
            <TextField label="Confirm new password" name="confirm" type="password" autoComplete="new-password"
              value={form.confirm} onChange={onChange} error={errors.confirm} disabled={saving} />
            <button type="submit" className="btn btn--primary login__submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save new password'}
            </button>
          </form>
          {serverError && <Alert tone="error">{serverError}</Alert>}
          </div>
          <p className="login__footer muted">
            {forced ? (
              <button type="button" className="btn btn--secondary btn--small" onClick={async () => { await logout(); navigate('/login', { replace: true }); }}>Sign out</button>
            ) : (
              <button type="button" className="btn btn--secondary btn--small" onClick={() => navigate(-1)}>Cancel</button>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
