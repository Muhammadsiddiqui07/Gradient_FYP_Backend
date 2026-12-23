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
import assessmentsRouter from '../controller/assessments.js';
import ocrRouter from '../controller/ocr.js';
import Admin from '../controller/admin.js'
import notificationsRouter from '../controller/notifications.js';
import adminQuizzesRouter from './adminQuizzes.js';
import quizzesRouter from './quizzes.js';
import quizAttemptsRouter from './quizAttempts.js';
import adminAnalyticsRouter from './adminAnalytics.js';
import issuesRouter from './issues.js';
import adminIssuesRouter from './adminIssues.js';
import adminPapersRouter from './adminPapers.js';
import pastPapersRouter from './pastPapers.js';

const router = express.Router()

router.use('/users', userRouter)
router.use('/map', mapRouter)
router.use('/ai', aiRouter)
router.use('/papers/uploads', pastPapersRouter)
router.use('/papers', papersRouter)
router.use('/geography', geographyRouter)
router.use('/history-sources', historySourcesRouter)
router.use('/chat-search-history', historyRouter)
router.use('/maths_numerical', mathsRouter)
router.use('/economics', economicsRouter)
router.use('/assessments', assessmentsRouter)
router.use('/ocr', ocrRouter)
router.use('/admin/papers', adminPapersRouter)
router.use('/admin' , Admin)
router.use('/admin/quizzes', adminQuizzesRouter)
router.use('/admin/analytics', adminAnalyticsRouter)
router.use('/admin/issues', adminIssuesRouter)
router.use('/quizzes', quizzesRouter)
router.use('/quiz-attempts', quizAttemptsRouter)
router.use('/issues', issuesRouter)
router.use('/notifications', notificationsRouter);

export default router;