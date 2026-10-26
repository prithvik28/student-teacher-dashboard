// Checks the login form BEFORE sending it, so users get instant, friendly feedback.
// The server will check again in Milestone 3: never trust the browser alone.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin({ email, password }) {
  const errors = {};
  const trimmed = (email || '').trim();

  if (!trimmed) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(trimmed)) errors.email = 'Enter a valid email address, like name@college.edu.';

  if (!password) errors.password = 'Enter your password.';
  else if (password.length < 8) errors.password = 'Password must be at least 8 characters.';

  return errors; // an empty object {} means "no problems"
}
