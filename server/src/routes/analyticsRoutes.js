import { Router } from 'express';
import { myAnalytics, classSubjectAnalytics, teacherOverview, mySubjectAverages, studentSubjectAverages, atRisk } from '../controllers/analyticsController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { classSubjectParamsSchema, idParamSchema, atRiskQuerySchema } from '../validators/schemas.js';

const router = Router();
router.get('/me', requireAuth, requireRole('student'), myAnalytics);
router.get('/me/subject-averages', requireAuth, requireRole('student'), mySubjectAverages);
router.get('/teacher-overview', requireAuth, requireRole('teacher'), teacherOverview);
router.get('/at-risk', requireAuth, requireRole('teacher'), validate(atRiskQuerySchema, 'query'), atRisk);
router.get('/students/:id/subject-averages', requireAuth, requireRole('teacher'), validate(idParamSchema, 'params'), studentSubjectAverages);
router.get('/classes/:classId/subjects/:subjectId', requireAuth, requireRole('teacher'), validate(classSubjectParamsSchema, 'params'), classSubjectAnalytics);
export default router;
