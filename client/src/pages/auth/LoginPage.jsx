import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import TextField from '../../components/ui/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { validateLogin } from '../../utils/validation.js';
import { useAuth, homePathFor } from '../../auth/AuthContext.jsx';

export default function LoginPage() {
  const { user, checking, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!checking && user) return <Navigate to={homePathFor(user)} replace />; // already signed in

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError('');
    const found = validateLogin(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const signedIn = await login(form.email.trim(), form.password);
      navigate(homePathFor(signedIn), { replace: true });
    } catch (err) {
      setServerError(err.message); // e.g. "Incorrect email or password."
      setSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth__panel">
        <p className="auth__brand">Student–Teacher Dashboard</p>
        <h1>Sign in</h1>
        <p className="muted">Use the account your teacher or college gave you.</p>

        <form onSubmit={handleSubmit} noValidate>
          <TextField label="Email" name="email" type="email" autoComplete="username"
            value={form.email} onChange={handleChange} error={errors.email} />
          <TextField label="Password" name="password" type="password" autoComplete="current-password"
            value={form.password} onChange={handleChange} error={errors.password} />
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        {serverError && <Alert tone="error">{serverError}</Alert>}

        <p className="auth__footer muted">
          Development build: demo accounts use fake data. <Link to="/status">System status</Link>
        </p>
      </div>
    </main>
  );
}
