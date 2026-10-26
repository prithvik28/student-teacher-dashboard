import { Router } from 'express';
import { createAssessment, listAssessments, getAssessmentSheet, saveResults } from '../controllers/assessmentController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createAssessmentSchema, saveResultsSchema, listAssessmentsQuerySchema, idParamSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth, requireRole('teacher')); // every route below: signed-in teachers only
router.get('/', validate(listAssessmentsQuerySchema, 'query'), listAssessments);
router.post('/', validate(createAssessmentSchema), createAssessment);
router.get('/:id', validate(idParamSchema, 'params'), getAssessmentSheet);
router.put('/:id/results', validate(idParamSchema, 'params'), validate(saveResultsSchema), saveResults);
export default router;
