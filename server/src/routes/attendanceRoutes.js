import { Router } from 'express';
import * as c from '../controllers/attendanceController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { classSubjectParamsSchema, attendanceQuerySchema, saveAttendanceSchema, attendanceHistoryQuerySchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);
const teacher = requireRole('teacher');
const pair = validate(classSubjectParamsSchema, 'params');

router.get('/me', requireRole('student'), c.myAttendance);
router.get('/me/history', requireRole('student'), validate(attendanceHistoryQuerySchema, 'query'), c.myAttendanceHistory);
router.get('/classes/:classId/subjects/:subjectId', teacher, pair, validate(attendanceQuerySchema, 'query'), c.getRegister);
router.put('/classes/:classId/subjects/:subjectId', teacher, pair, validate(saveAttendanceSchema), c.saveRegister);
router.get('/classes/:classId/subjects/:subjectId/summary', teacher, pair, c.classSummary);
export default router;
