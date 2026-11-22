import { Router } from 'express';
import { myClasses, getProfile, updateProfile } from '../controllers/meController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/schemas.js';

const router = Router();
router.get('/classes', requireAuth, requireRole('student', 'teacher'), myClasses);
router.get('/profile', requireAuth, getProfile);
router.patch('/profile', requireAuth, validate(updateProfileSchema), updateProfile);
export default router;
