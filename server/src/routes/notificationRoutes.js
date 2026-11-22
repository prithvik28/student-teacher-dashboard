import { Router } from 'express';
import * as c from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, notificationListQuerySchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);
router.get('/', validate(notificationListQuerySchema, 'query'), c.list);
router.post('/read-all', c.markAllRead);
router.post('/:id/read', validate(idParamSchema, 'params'), c.markRead);
export default router;
