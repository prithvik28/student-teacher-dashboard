import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

const tooMany = (message) => ({ success: false, error: { message } });

// Slows down password guessing: limited attempts per IP + email every 15 minutes.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.loginRateLimit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${String(req.body?.email || '').toLowerCase()}`,
  message: tooMany('Too many sign-in attempts. Please wait 15 minutes and try again.'),
});

// A general ceiling for all API traffic from one IP.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooMany('Too many requests. Please slow down.'),
});
