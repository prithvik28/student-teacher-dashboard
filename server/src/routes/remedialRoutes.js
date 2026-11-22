import { Router } from 'express';
import * as c from '../controllers/remedialController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { classSubjectQuerySchema, assignRemedialSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);
router.get('/me', requireRole('student'), c.mine);
router.get('/overview', requireRole('teacher'), validate(classSubjectQuerySchema, 'query'), c.overview);
router.get('/progress', requireRole('teacher'), validate(classSubjectQuerySchema, 'query'), c.progress);
router.post('/assign', requireRole('teacher'), validate(assignRemedialSchema), c.assign);
export default router;
