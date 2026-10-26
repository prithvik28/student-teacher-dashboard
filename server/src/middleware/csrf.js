import crypto from 'node:crypto';
import { CSRF_COOKIE } from '../services/tokenService.js';
import { httpError } from '../utils/httpError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const EXEMPT_PATHS = new Set(['/api/auth/login']); // no session exists yet at login

// "Double-submit" CSRF protection.
// A malicious website can make your browser SEND our cookies, but it cannot READ them.
// So for every request that changes data, our page must copy the CSRF cookie into the
// X-CSRF-Token header. If the two don't match, the request did not come from our page.
export function requireCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method) || EXEMPT_PATHS.has(req.baseUrl + req.path)) return next();

  const cookieValue = req.cookies?.[CSRF_COOKIE];
  const headerValue = req.get('x-csrf-token');
  if (!cookieValue || !headerValue) return next(httpError(403, 'Security check failed. Please refresh and try again.'));

  const a = Buffer.from(cookieValue);
  const b = Buffer.from(headerValue);
  // timingSafeEqual compares without leaking how many characters matched
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(httpError(403, 'Security check failed. Please refresh and try again.'));
  }
  next();
}
