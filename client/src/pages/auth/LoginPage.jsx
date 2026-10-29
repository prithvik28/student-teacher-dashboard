import { useId, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import TextField from '../../components/ui/TextField.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { validateLogin } from '../../utils/validation.js';
import { useAuth, homePathFor } from '../../auth/AuthContext.jsx';

const FEATURES = [
  ['Topic-wise marks', 'See strengths and gaps per topic, not just one total.'],
  ['Attendance & early alerts', 'Teachers spot students who need support sooner.'],
  ['Personal study plans', 'Three concrete practice ideas for each weak topic.'],
];

export default function LoginPage() {
  const { user, checking, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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
      <section className="login__brand" aria-labelledby="brand-title">
        <div className="login__brand-inner">
          <p className="login__logo" aria-hidden="true">STD</p>
          <h2 id="brand-title" className="login__app-name">Student–Teacher Dashboard</h2>
          <p className="login__tagline">
            <span className="login__sdg">SDG 4</span> Quality Education: clear, timely feedback for every student.
          </p>
          <ul className="login__features">
            {FEATURES.map(([title, text]) => (
              <li key={title}>
                <span className="login__tick" aria-hidden="true">✓</span>
                <span><strong>{title}</strong><br /><span className="login__feature-text">{text}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="login__form-side">
        <div className="login__card">
          <h1>Sign in</h1>
          <p className="muted">Use the account your teacher or college gave you.</p>

          <form onSubmit={handleSubmit} noValidate aria-busy={submitting} aria-describedby={serverError ? 'login-error' : undefined}>
            <TextField ref={emailRef} label="Email" name="email" type="email" autoComplete="username" inputMode="email"
              placeholder="name@college.edu" value={form.email} onChange={handleChange} error={errors.email} disabled={submitting} />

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
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          {/* role="alert" is announced immediately by screen readers */}
          <div id="login-error" aria-live="assertive">
            {serverError && <Alert tone="error">{serverError}</Alert>}
          </div>

          <p className="login__footer muted">
            Student–Teacher Dashboard · SDG 4 · Demo data. <Link to="/status">System status</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
