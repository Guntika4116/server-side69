import { Router } from 'express';
import * as controller from '../controllers/authController.js';

const router = Router();
router.post('/login', controller.login);
router.get('/me', controller.me);
router.post('/logout', controller.logout);

export default router;
