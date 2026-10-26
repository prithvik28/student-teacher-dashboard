import { Router } from 'express';
import { listClassStudents } from '../controllers/classController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, paginationSchema } from '../validators/schemas.js';

const router = Router();
router.get(
  '/:id/students',
  requireAuth,
  requireRole('teacher'),
  validate(idParamSchema, 'params'),
  validate(paginationSchema, 'query'),
  listClassStudents,
);
export default router;
