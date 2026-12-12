import express from 'express';
import {
    createQuiz,
    getQuizById,
    listQuizzes,
    removeQuiz,
    updateQuiz
} from '../controller/adminQuizzes.js';

const router = express.Router();

router.post('/', createQuiz);
router.get('/', listQuizzes);
router.get('/:quizId', getQuizById);
router.patch('/:quizId', updateQuiz);
router.delete('/:quizId', removeQuiz);

export default router;
