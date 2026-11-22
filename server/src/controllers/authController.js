import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { setAuthCookies, clearAuthCookies } from '../services/tokenService.js';
import { httpError } from '../utils/httpError.js';
import { env } from '../config/env.js';
import { audit } from '../services/auditService.js';

// A throwaway hash made once at startup. If the email doesn't exist we still run bcrypt against it,
// so "wrong email" and "wrong password" take about the same time (harder to guess which emails exist).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.bcryptRounds);

export async function login(req, res) {
  const { email, password } = req.valid.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !passwordOk) throw httpError(401, 'Incorrect email or password.');
  if (user.status !== 'active') throw httpError(403, 'This account is disabled. Please contact your administrator.');

  setAuthCookies(res, user);
  res.json({ success: true, data: { user: user.toJSON() } });
}

// POST /api/auth/change-password  { currentPassword, newPassword }
// Used for the forced change after first login / an admin reset, and any time the user wants.
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  const user = await User.findById(req.user.id).select('+passwordHash');

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw httpError(400, 'Some information is missing or invalid.', { currentPassword: 'Your current password is not correct.' });
  }
  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    throw httpError(400, 'Some information is missing or invalid.', { newPassword: 'Choose a password different from your current one.' });
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.bcryptRounds);
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000); // whole seconds, to compare with the JWT
  await user.save();
  await audit(user._id, 'user.password_change', 'User', user._id, undefined, { by: 'self' });

  setAuthCookies(res, user); // a fresh session, since older ones are now invalid
  res.json({ success: true, data: { user: user.toJSON() } });
}

export function logout(req, res) {
  clearAuthCookies(res);
  res.json({ success: true, data: { message: 'Signed out.' } });
}

export function me(req, res) {
  res.json({ success: true, data: { user: req.user.doc.toJSON() } });
}
