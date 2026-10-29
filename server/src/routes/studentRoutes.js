import { Router } from 'express';
import { getStudent, myReportCard, studentReportCard } from '../controllers/studentController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/schemas.js';

const router = Router();
// "/me/..." must come before "/:id" routes.
router.get('/me/report-card.pdf', requireAuth, requireRole('student'), myReportCard);
router.get('/:id/report-card.pdf', requireAuth, requireRole('student', 'teacher'), validate(idParamSchema, 'params'), studentReportCard);
router.get('/:id', requireAuth, requireRole('student', 'teacher'), validate(idParamSchema, 'params'), getStudent);
export default router;
