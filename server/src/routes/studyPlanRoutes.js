import { Router } from 'express';
import { myStudyPlan, personalise } from '../controllers/studyPlanController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimits.js';

const router = Router();
router.use(requireAuth, requireRole('student'));
router.get('/me', myStudyPlan);
router.post('/me/personalise', aiLimiter, personalise);
export default router;
