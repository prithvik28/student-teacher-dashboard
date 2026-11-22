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

// AI questions cost money, so each student gets a limited number per hour.
// The limit is read on every request (AI_QUESTIONS_PER_HOUR in .env, default 20).
export const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: () => Number(process.env.AI_QUESTIONS_PER_HOUR) || 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `ai:${req.user.id}`, // per signed-in student, not per IP
  message: tooMany('You have reached the limit of AI questions for this hour. Please try again later.'),
});

// Password changes: limited per signed-in user, so nobody can guess the current password endlessly.
export const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: () => Number(process.env.LOGIN_RATE_LIMIT) || 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `pw:${req.user.id}`,
  message: tooMany('Too many password change attempts. Please wait 15 minutes and try again.'),
});
