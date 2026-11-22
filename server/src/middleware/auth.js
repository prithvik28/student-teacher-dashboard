import { User } from '../models/index.js';
import { AUTH_COOKIE, verifySessionToken } from '../services/tokenService.js';
import { httpError } from '../utils/httpError.js';

// Addresses a user may still reach while they are forced to change their password.
const PASSWORD_CHANGE_ALLOWED = new Set(['/api/auth/me', '/api/auth/change-password']);

// requireAuth: "Are you signed in?"
// Reads the session cookie, checks its signature, then RE-LOADS the user from the database,
// so a disabled account loses access immediately, and the role always comes from the DB, never the browser.
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return next(httpError(401, 'Please sign in.'));

  let payload;
  try {
    payload = verifySessionToken(token);
  } catch {
    return next(httpError(401, 'Your session has expired. Please sign in again.'));
  }

  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'active') return next(httpError(401, 'Please sign in.'));

  // A session issued before the last password change (e.g. an admin reset) is no longer valid.
  if (user.passwordChangedAt && Math.floor(user.passwordChangedAt.getTime() / 1000) > payload.iat) {
    return next(httpError(401, 'Your password was changed. Please sign in again.'));
  }

  // Forced password change: until a new password is chosen, only these addresses work.
  const url = (req.baseUrl + req.path).replace(/\/$/, '');
  if (user.mustChangePassword && !PASSWORD_CHANGE_ALLOWED.has(url)) {
    const err = httpError(403, 'Please choose a new password before continuing.');
    err.code = 'PASSWORD_CHANGE_REQUIRED';
    return next(err);
  }

  req.user = { id: String(user._id), role: user.role, name: user.name, email: user.email, doc: user };
  next();
}

// requireRole('teacher'): "Is your role allowed here?"
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(httpError(403, 'You do not have permission to do this.'));
    }
    next();
  };
}
