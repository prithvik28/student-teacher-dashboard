import { Router } from 'express';
import * as c from '../controllers/assignmentController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, createAssignmentSchema, updateAssignmentSchema, submissionSchema, listAssignmentsQuerySchema, evaluateSubmissionSchema, submissionParamsSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);
const teacher = requireRole('teacher');
const student = requireRole('student');
const id = validate(idParamSchema, 'params');

// Student routes ("/mine" must come before "/:id" style routes)
router.get('/mine', student, c.listForStudent);
router.get('/mine/:id', student, id, c.getForStudent);
router.put('/mine/:id/submission', student, id, validate(submissionSchema), c.submit);

// Teacher routes
router.get('/', teacher, validate(listAssignmentsQuerySchema, 'query'), c.listForTeacher);
router.post('/', teacher, validate(createAssignmentSchema), c.createAssignment);
router.get('/:id/submissions', teacher, id, c.getSubmissions);
router.put('/:id/submissions/:studentId/evaluate', teacher, validate(submissionParamsSchema, 'params'), validate(evaluateSubmissionSchema), c.evaluate);
router.patch('/:id', teacher, id, validate(updateAssignmentSchema), c.updateAssignment);
router.post('/:id/publish', teacher, id, c.publishAssignment);
router.post('/:id/close', teacher, id, c.closeAssignment);
router.delete('/:id', teacher, id, c.deleteAssignment);
export default router;
