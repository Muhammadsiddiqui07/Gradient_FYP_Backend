import express from 'express';
import VerifyToken from '../middleware/index.js';
import requireRole from '../middleware/requireRole.js';
import {
    downloadStudentPastPaper,
    listStudentPastPapers
} from '../controller/pastPapers.js';

const router = express.Router();

router.use(VerifyToken, requireRole('user'));
router.get('/', listStudentPastPapers);
router.get('/:paperId/file', downloadStudentPastPaper);

export default router;
