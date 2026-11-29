import express from 'express';
import notificationsService from '../services/notifications.js';

const router = express.Router();

router.use('/', notificationsService);

export default router;
