import { Router } from 'express';
import * as c from '../controllers/announcementController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, createAnnouncementSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);
router.get('/', requireRole('student', 'teacher'), c.list);
router.post('/', requireRole('teacher'), validate(createAnnouncementSchema), c.create);
router.delete('/:id', requireRole('teacher'), validate(idParamSchema, 'params'), c.remove);
export default router;
