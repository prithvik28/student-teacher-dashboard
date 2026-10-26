import { Router } from 'express';
import { myAnalytics, classSubjectAnalytics, teacherOverview } from '../controllers/analyticsController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { classSubjectParamsSchema } from '../validators/schemas.js';

const router = Router();
router.get('/me', requireAuth, requireRole('student'), myAnalytics);
router.get('/teacher-overview', requireAuth, requireRole('teacher'), teacherOverview);
router.get('/classes/:classId/subjects/:subjectId', requireAuth, requireRole('teacher'), validate(classSubjectParamsSchema, 'params'), classSubjectAnalytics);
export default router;
