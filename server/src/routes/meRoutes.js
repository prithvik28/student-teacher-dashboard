import { Router } from 'express';
import { myClasses } from '../controllers/meController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.get('/classes', requireAuth, requireRole('student', 'teacher'), myClasses);
export default router;
