import Joi from 'joi';
import mongoose from 'mongoose';
import {
    getAnalyticsOverview,
    getPassRate,
    getPerformanceTrend,
    getStudentPerformance,
    getSubjectPerformance,
    getWeakStudents
} from '../services/adminAnalytics.js';
import { sendQuizError } from './quizErrors.js';

const dateRangeFields = {
    fromDate: Joi.string().isoDate(),
    toDate: Joi.string().isoDate(),
    subject: Joi.string().trim().min(1).max(100)
};

function validateDateRange(filters, helpers) {
    if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
        return helpers.error('any.invalid');
    }
    return filters;
}

const analyticsQuerySchema = Joi.object(dateRangeFields)
    .unknown(false)
    .custom(validateDateRange, 'date range validation');

const performanceQuerySchema = Joi.object({
    ...dateRangeFields,
    interval: Joi.string().valid('day', 'week', 'month').default('day')
}).unknown(false).custom(validateDateRange, 'date range validation');

const weakStudentsQuerySchema = Joi.object({
    ...dateRangeFields,
    limit: Joi.number().integer().min(1).max(100).default(10)
}).unknown(false).custom(validateDateRange, 'date range validation');

async function validateQuery(req, schema) {
    return schema.validateAsync(req.query, {
        abortEarly: false,
        convert: true
    });
}

export async function getOverview(req, res) {
    try {
        const filters = await validateQuery(req, analyticsQuerySchema);
        const data = await getAnalyticsOverview(filters);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return sendQuizError(res, error, 'fetching analytics overview', 'Failed to fetch analytics overview.');
    }
}

export async function getPerformance(req, res) {
    try {
        const filters = await validateQuery(req, performanceQuerySchema);
        const data = await getPerformanceTrend(filters);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return sendQuizError(res, error, 'fetching performance analytics', 'Failed to fetch performance analytics.');
    }
}

export async function getSubjects(req, res) {
    try {
        const filters = await validateQuery(req, analyticsQuerySchema);
        const data = await getSubjectPerformance(filters);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return sendQuizError(res, error, 'fetching subject analytics', 'Failed to fetch subject analytics.');
    }
}

export async function getPassRateAnalytics(req, res) {
    try {
        const filters = await validateQuery(req, analyticsQuerySchema);
        const data = await getPassRate(filters);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return sendQuizError(res, error, 'fetching pass-rate analytics', 'Failed to fetch pass-rate analytics.');
    }
}

export async function getWeakStudentAnalytics(req, res) {
    try {
        const filters = await validateQuery(req, weakStudentsQuerySchema);
        const data = await getWeakStudents(filters, filters.limit);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return sendQuizError(res, error, 'fetching weak-student analytics', 'Failed to fetch weak-student analytics.');
    }
}

export async function getStudentAnalytics(req, res) {
    if (!mongoose.isValidObjectId(req.params.studentId)) {
        return res.status(400).json({ success: false, message: 'Invalid student ID.' });
    }

    try {
        const filters = await validateQuery(req, analyticsQuerySchema);
        const data = await getStudentPerformance(req.params.studentId, filters);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return sendQuizError(res, error, 'fetching student analytics', 'Failed to fetch student analytics.');
    }
}
