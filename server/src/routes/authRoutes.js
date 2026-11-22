import { Router } from 'express';
import { login, logout, me, changePassword } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginLimiter, passwordChangeLimiter } from '../middleware/rateLimits.js';
import { loginSchema, changePasswordSchema } from '../validators/schemas.js';

const router = Router();
// Middleware runs left to right: rate limit -> validate -> controller
router.post('/login', loginLimiter, validate(loginSchema), login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);
router.post('/change-password', requireAuth, passwordChangeLimiter, validate(changePasswordSchema), changePassword);
export default router;
