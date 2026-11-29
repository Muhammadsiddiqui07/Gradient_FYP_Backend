import express from 'express';
import userRouter from '../controller/user.js'
import mapRouter from '../controller/map.js';
import aiRouter from '../controller/ai.js';
import papersRouter from '../controller/papers.js';
import geographyRouter from '../controller/geography.js';
import historySourcesRouter from '../controller/history_sources.js';
import historyRouter from '../controller/history.js';
import mathsRouter from '../controller/maths.js';
import economicsRouter from '../controller/economics.js';
import Admin from '../controller/admin.js'
import notificationsRouter from '../controller/notifications.js';

const router = express.Router()

router.use('/users', userRouter)
router.use('/map', mapRouter)
router.use('/ai', aiRouter)
router.use('/papers', papersRouter)
router.use('/geography', geographyRouter)
router.use('/history-sources', historySourcesRouter)
router.use('/chat-search-history', historyRouter)
router.use('/maths_numerical', mathsRouter)
router.use('/economics', economicsRouter)
router.use('/admin' , Admin)
router.use('/notifications', notificationsRouter);

export default router;