import express from 'express';
import VerifyToken from '../middleware/index.js';
import requireRole from '../middleware/requireRole.js';
import { create, getMineById, listMine } from '../controller/issues.js';

const router = express.Router();

router.use(VerifyToken, requireRole('user'));
router.post('/', create);
router.get('/my', listMine);
router.get('/:issueId', getMineById);

export default router;
