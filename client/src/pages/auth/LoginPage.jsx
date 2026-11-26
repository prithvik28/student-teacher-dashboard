import { useId, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import TextField from '../../components/ui/TextField.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { validateLogin } from '../../utils/validation.js';
import { useAuth, homePathFor } from '../../auth/AuthContext.jsx';

import BrandMark from '../../components/ui/BrandMark.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { BRAND } from '../../config/brand.js';

const ROLES = {
  student: { label: 'Student', icon: 'cap', placeholder: 'e.g. rahulsharma001@bmspc.ac.in', hint: 'See your marks, assignments, study plan and AI tutor.' },
  teacher: { label: 'Teacher', icon: 'users', placeholder: 'e.g. anithasharma@bmspc.ac.in', hint: 'Enter marks, track classes and support every learner.' },
};
// Admin mode only changes the wording too. It is never sent to the server: the account's real role decides access.
const ADMIN = { label: 'Admin', placeholder: 'admin@school.edu', hint: 'For school administrators. Sign in with your admin email and password to manage student accounts.' };
const modeFor = (role) => (role === 'admin' ? ADMIN : ROLES[role]);
const FEATURES = [['Topic-wise marks', 'tone-lav'], ['Remedial learning', 'tone-peach'], ['AI tutor', 'tone-sky'], ['Study planner', 'tone-mint']];

export default function LoginPage() {
  const { user, checking, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('student'); // only changes the wording; the server decides the real role
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const passwordId = useId();

  if (!checking && user) return <Navigate to={homePathFor(user)} replace />; // already signed in

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined })); // clear a field's error as soon as it's edited
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError('');
    const found = validateLogin(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      (found.email ? emailRef : passwordRef).current?.focus(); // move focus to the first problem
      return;
    }

    setSubmitting(true);
    try {
      const signedIn = await login(form.email.trim(), form.password);
      navigate(homePathFor(signedIn), { replace: true });
    } catch (err) {
      setServerError(err.message); // e.g. "Incorrect email or password."
      setSubmitting(false);
      passwordRef.current?.focus();
    }
  }

  const passwordErrorId = `${passwordId}-error`;

  return (
    <main className="login">
      <section className="login__art" aria-labelledby="brand-title">
        <div className="login__art-frame">
          <div className="login__art-img">
            <img src="/login-illustration.webp" alt="An open book with science and learning icons rising from its pages" width="760" height="940" />
          </div>
          <div className="login__art-caption">
            <h2 id="brand-title">Learn, practise and grow every day</h2>
            <p>Your marks, assignments, remedial practice and study plan in one friendly place.</p>
            <ul className="login__features">
              {FEATURES.map(([text, tone]) => <li key={text} className={`chip ${tone}`}>{text}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="login__form-side">
        <div className="login__card">
          <BrandMark />
          <h1>Welcome back</h1>
          <p className="muted">Sign in with the account your school gave you.</p>

          <div className="login__panel">
          <div className="role-tabs" role="group" aria-label="I am a">
            {Object.entries(ROLES).map(([key, r]) => (
              <button key={key} type="button" aria-pressed={role === key} onClick={() => setRole(key)}>
                <Icon name={r.icon} /> {r.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--secondary login__admin" aria-pressed={role === 'admin'} onClick={() => setRole('admin')}>
            <Icon name="shield" /> Admin Login
          </button>
          {role === 'admin' ? (
            <div className="login__admin-note" role="note" aria-label="Admin login">
              <strong>Admin login</strong>
              <p className="small">{ADMIN.hint} Access is given only if your account really is an administrator account.</p>
            </div>
          ) : (
            <p className="muted small" style={{ marginTop: 0 }}>{ROLES[role].hint}</p>
          )}

          <form onSubmit={handleSubmit} noValidate aria-busy={submitting} aria-describedby={serverError ? 'login-error' : undefined}>
            <TextField ref={emailRef} label="Email" name="email" type="email" autoComplete="username" inputMode="email"
              placeholder={modeFor(role).placeholder} value={form.email} onChange={handleChange} error={errors.email} disabled={submitting} />

            <div className="field">
              <label htmlFor={passwordId}>Password</label>
              <div className="password-input">
                <input
                  ref={passwordRef}
                  id={passwordId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handleChange}
                  disabled={submitting}
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={errors.password ? passwordErrorId : undefined}
                />
                <button
                  type="button"
                  className="password-input__toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-controls={passwordId}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.password && <p id={passwordErrorId} className="field__error">{errors.password}</p>}
            </div>

            <button type="submit" className="btn btn--primary login__submit" disabled={submitting}>
              {submitting && <span className="spinner" aria-hidden="true" />}
              {submitting ? 'Signing in…' : role === 'admin' ? 'Sign in as admin' : 'Sign in'}
            </button>
          </form>

          {/* role="alert" is announced immediately by screen readers */}
          <div id="login-error" aria-live="assertive">
            {serverError && <Alert tone="error">{serverError}</Alert>}
          </div>

          </div>
          <p className="login__footer muted">
            {BRAND.name} · Demo data. <Link to="/status">System status</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
