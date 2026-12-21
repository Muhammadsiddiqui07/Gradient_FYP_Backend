import express from 'express';
import VerifyToken from '../middleware/index.js';
import requireRole from '../middleware/requireRole.js';
import { generateAIQuiz, getPublishedById, listPublished } from '../controller/quizzes.js';

const router = express.Router();

router.use(VerifyToken, requireRole('user'));
router.post('/generate', generateAIQuiz);
router.get('/', listPublished);
router.get('/:quizId', getPublishedById);

export default router;
