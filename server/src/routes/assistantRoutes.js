import { Router } from 'express';
import * as c from '../controllers/assistantController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimits.js';
import { askSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth, requireRole('student'));
router.get('/options', c.options);
// Validate first, so a typo doesn't use up one of the student's hourly questions.
router.post('/ask', validate(askSchema), aiLimiter, c.ask);
router.get('/history', c.history);
router.delete('/history', c.clearHistory);
export default router;
