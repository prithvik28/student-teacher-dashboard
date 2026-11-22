import { Router } from 'express';
import * as c from '../controllers/studyTaskController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, studyTaskQuerySchema, createStudyTaskSchema, updateStudyTaskSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth, requireRole('student'));
router.get('/', validate(studyTaskQuerySchema, 'query'), c.list);
router.post('/', validate(createStudyTaskSchema), c.create);
router.post('/generate', c.generate);
router.patch('/:id', validate(idParamSchema, 'params'), validate(updateStudyTaskSchema), c.update);
router.delete('/:id', validate(idParamSchema, 'params'), c.remove);
export default router;
