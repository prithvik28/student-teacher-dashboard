import { Router } from 'express';
import { getStudent } from '../controllers/studentController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/schemas.js';

const router = Router();
router.get('/:id', requireAuth, requireRole('student', 'teacher'), validate(idParamSchema, 'params'), getStudent);
export default router;
