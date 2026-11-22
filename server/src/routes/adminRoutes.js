import { Router } from 'express';
import { listClasses, listStudents, createStudent, setStudentStatus, resetStudentPassword } from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, adminListStudentsQuerySchema, adminCreateStudentSchema, adminStatusSchema } from '../validators/schemas.js';

// Every address here is for admins only: signed in AND role "admin" (checked on the server).
const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/classes', listClasses);
router.get('/students', validate(adminListStudentsQuerySchema, 'query'), listStudents);
router.post('/students', validate(adminCreateStudentSchema), createStudent);
router.patch('/students/:id/status', validate(idParamSchema, 'params'), validate(adminStatusSchema), setStudentStatus);
router.post('/students/:id/reset-password', validate(idParamSchema, 'params'), resetStudentPassword);
export default router;
