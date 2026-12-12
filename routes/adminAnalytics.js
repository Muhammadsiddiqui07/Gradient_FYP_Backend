import express from 'express';
import {
    getOverview,
    getPassRateAnalytics,
    getPerformance,
    getStudentAnalytics,
    getSubjects,
    getWeakStudentAnalytics
} from '../controller/adminAnalytics.js';

const router = express.Router();

router.get('/overview', getOverview);
router.get('/performance', getPerformance);
router.get('/subjects', getSubjects);
router.get('/pass-rate', getPassRateAnalytics);
router.get('/weak-students', getWeakStudentAnalytics);
router.get('/student/:studentId', getStudentAnalytics);

export default router;
