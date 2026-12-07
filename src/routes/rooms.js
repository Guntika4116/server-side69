import { Router } from 'express';
import * as controller from '../controllers/roomsController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireAdmin);
router.post('/', controller.createRoom);
router.get('/', controller.listRooms);
router.put('/:id', controller.updateRoom);
router.delete('/:id', controller.deleteRoom);

export default router;
