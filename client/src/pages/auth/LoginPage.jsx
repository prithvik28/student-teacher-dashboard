import { useState } from 'react';
import { Link } from 'react-router';
import TextField from '../../components/ui/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { validateLogin } from '../../utils/validation.js';

export default function LoginPage() {
  // "Controlled inputs": React state holds what the user typed.
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value })); // copy old values, replace one field
  }

  function handleSubmit(event) {
    event.preventDefault(); // stop the browser reloading the page
    const found = validateLogin(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setNotice('');
      return;
    }
    // Honest placeholder: the server login is built in Milestone 3.
    setNotice('The form is valid, but sign-in is not connected to the server yet. It arrives in Milestone 3.');
  }

  return (
    <main className="auth">
      <div className="auth__panel">
        <p className="auth__brand">Student–Teacher Dashboard</p>
        <h1>Sign in</h1>
        <p className="muted">Use the account your teacher or college gave you.</p>

        <form onSubmit={handleSubmit} noValidate>
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
            value={form.email}
            onChange={handleChange}
            error={errors.email}
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            error={errors.password}
          />
          <Button type="submit">Sign in</Button>
        </form>

        {notice && <Alert tone="info">{notice}</Alert>}

        <div className="auth__preview">
          <p className="muted">Developer preview of the layouts (no sign-in, no data):</p>
          <div className="auth__preview-links">
            <Link to="/student/dashboard">Student layout</Link>
            <Link to="/teacher/dashboard">Teacher layout</Link>
            <Link to="/status">System status</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
