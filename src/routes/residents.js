import { Router } from 'express';
import * as controller from '../controllers/residentsController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireAdmin);
router.post('/', controller.createResident);
router.get('/', controller.listResidents);
router.patch('/:id', controller.updateResident);

export default router;
