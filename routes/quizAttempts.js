import express from 'express';
import VerifyToken from '../middleware/index.js';
import requireRole from '../middleware/requireRole.js';
import { getMineById, listMine, submit } from '../controller/quizAttempts.js';

const router = express.Router();

router.use(VerifyToken, requireRole('user'));
router.post('/', submit);
router.get('/my', listMine);
router.get('/:attemptId', getMineById);

export default router;
