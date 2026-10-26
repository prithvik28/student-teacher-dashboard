import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { setAuthCookies, clearAuthCookies } from '../services/tokenService.js';
import { httpError } from '../utils/httpError.js';
import { env } from '../config/env.js';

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

export function logout(req, res) {
  clearAuthCookies(res);
  res.json({ success: true, data: { message: 'Signed out.' } });
}

export function me(req, res) {
  res.json({ success: true, data: { user: req.user.doc.toJSON() } });
}
