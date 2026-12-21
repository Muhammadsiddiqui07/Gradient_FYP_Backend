import express from 'express';
import {
    evaluateAssessment,
    getAssessmentHistory,
    getAssessmentProgress
} from '../services/assessments.js';
import VerifyToken from '../middleware/index.js';

const router = express.Router();

const getAuthenticatedIdentity = (req, res) => {
    const userId = req.user?._id;
    if (!userId) {
        res.status(401).json({ message: 'Authenticated user ID is missing from token.' });
        return null;
    }

    return {
        token: req.headers.authorization.split(' ')[1],
        userId: String(userId)
    };
};

const sendPythonError = (res, error, message) => {
    console.error(message, error.response?.data || error.message);
    if (error.response) {
        return res.status(error.response.status).json(error.response.data);
    }
    return res.status(error.statusCode || 502).json({
        detail: error.message || message
    });
};

router.post('/evaluate', VerifyToken, async (req, res) => {
    const identity = getAuthenticatedIdentity(req, res);
    if (!identity) return;

    try {
        const result = await evaluateAssessment(req.body, identity.token, identity.userId);
        return res.json(result);
    } catch (error) {
        return sendPythonError(res, error, 'Assessment evaluation failed');
    }
});

router.get('/history', VerifyToken, async (req, res) => {
    const identity = getAuthenticatedIdentity(req, res);
    if (!identity) return;

    try {
        const result = await getAssessmentHistory(identity.token, identity.userId, req.query.subject);
        return res.json(result);
    } catch (error) {
        return sendPythonError(res, error, 'Assessment history request failed');
    }
});

router.get('/progress', VerifyToken, async (req, res) => {
    const identity = getAuthenticatedIdentity(req, res);
    if (!identity) return;

    try {
        const result = await getAssessmentProgress(identity.token, identity.userId, req.query.subject);
        return res.json(result);
    } catch (error) {
        return sendPythonError(res, error, 'Assessment progress request failed');
    }
});

export default router;
