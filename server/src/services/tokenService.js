import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const AUTH_COOKIE = 'std_session';
export const CSRF_COOKIE = 'std_csrf';

// A JWT is a signed note saying "this is user X with role Y, valid until Z".
// Only the server knows JWT_SECRET, so nobody can forge or edit the note.
export function signSessionToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
}

export function verifySessionToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }); // throws if fake or expired
}

export function newCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function baseCookieOptions() {
  return {
    sameSite: 'lax', // browser won't send it on most cross-site requests
    secure: env.isProduction, // HTTPS-only in production
    path: '/',
    maxAge: 8 * 60 * 60 * 1000, // 8 hours in milliseconds
  };
}

export function setAuthCookies(res, user) {
  // httpOnly: JavaScript in the page CANNOT read this cookie, so an XSS bug can't steal it.
  res.cookie(AUTH_COOKIE, signSessionToken(user), { ...baseCookieOptions(), httpOnly: true });
  // The CSRF cookie IS readable by our page: it copies the value into a header on every change request.
  res.cookie(CSRF_COOKIE, newCsrfToken(), { ...baseCookieOptions(), httpOnly: false });
}

export function clearAuthCookies(res) {
  const { maxAge, ...opts } = baseCookieOptions(); // eslint-disable-line no-unused-vars
  res.clearCookie(AUTH_COOKIE, { ...opts, httpOnly: true });
  res.clearCookie(CSRF_COOKIE, opts);
}
