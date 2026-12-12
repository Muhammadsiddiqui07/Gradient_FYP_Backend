import express from 'express';
import {
    assign,
    getById,
    list,
    resolve,
    updateStatus
} from '../controller/adminIssues.js';

const router = express.Router();

router.get('/', list);
router.get('/:issueId', getById);
router.patch('/:issueId/assign', assign);
router.patch('/:issueId/status', updateStatus);
router.post('/:issueId/resolution', resolve);

export default router;
