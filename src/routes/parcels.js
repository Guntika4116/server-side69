import { Router } from 'express';
import * as controller from '../controllers/parcelsController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.get('/', requireAdmin, controller.validateStatus, controller.listParcels);
router.get('/me', controller.validateStatus, controller.listMyParcels);
router.post('/', requireAdmin, controller.createParcel);
router.patch('/:id/pickup', requireAdmin, controller.pickupParcel);
router.get('/:id', controller.getParcel);
router.patch('/:id', requireAdmin, controller.updateParcel);

export default router;
