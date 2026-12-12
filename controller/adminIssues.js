import Joi from 'joi';
import mongoose from 'mongoose';
import {
    assignIssue,
    getAdminIssue,
    listAdminIssues,
    resolveIssue,
    updateIssueStatus
} from '../services/issues.js';
import { sendIssueError } from './issueErrors.js';

const issueCategories = ['quiz', 'account', 'ai_response', 'technical', 'other'];
const issueStatuses = ['open', 'assigned', 'in_progress', 'resolved', 'closed'];

const listIssuesSchema = Joi.object({
    status: Joi.string().valid(...issueStatuses),
    priority: Joi.string().valid('low', 'medium', 'high', 'urgent'),
    category: Joi.string().valid(...issueCategories),
    assigneeId: Joi.string().hex().length(24),
    fromDate: Joi.string().isoDate(),
    toDate: Joi.string().isoDate(),
    search: Joi.string().trim().max(160),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
}).unknown(false).custom((filters, helpers) => {
    if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
        return helpers.error('any.invalid');
    }
    return filters;
}, 'issue date range validation');

const assignIssueSchema = Joi.object({
    assigneeId: Joi.string().hex().length(24).required()
}).unknown(false);

const updateStatusSchema = Joi.object({
    status: Joi.string().valid('open', 'in_progress', 'closed').required()
}).unknown(false);

const resolveIssueSchema = Joi.object({
    resolutionNote: Joi.string().trim().min(5).max(3000).required()
}).unknown(false);

function isValidIssueId(issueId) {
    return mongoose.isValidObjectId(issueId);
}

export async function list(req, res) {
    try {
        const filters = await listIssuesSchema.validateAsync(req.query, {
            abortEarly: false,
            convert: true
        });
        const result = await listAdminIssues(filters);
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return sendIssueError(res, error, 'fetching admin issues', 'Failed to fetch issues.');
    }
}

export async function getById(req, res) {
    if (!isValidIssueId(req.params.issueId)) {
        return res.status(400).json({ success: false, message: 'Invalid issue ID.' });
    }

    try {
        const issue = await getAdminIssue(req.params.issueId);
        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found.' });
        }
        return res.status(200).json({ success: true, data: issue });
    } catch (error) {
        return sendIssueError(res, error, 'fetching admin issue', 'Failed to fetch issue.');
    }
}

export async function assign(req, res) {
    if (!isValidIssueId(req.params.issueId)) {
        return res.status(400).json({ success: false, message: 'Invalid issue ID.' });
    }

    try {
        const payload = await assignIssueSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const issue = await assignIssue(
            req.params.issueId,
            payload.assigneeId,
            req.user?._id ?? null
        );
        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found.' });
        }
        return res.status(200).json({
            success: true,
            message: 'Issue assigned successfully.',
            data: issue
        });
    } catch (error) {
        return sendIssueError(res, error, 'assigning issue', 'Failed to assign issue.');
    }
}

export async function updateStatus(req, res) {
    if (!isValidIssueId(req.params.issueId)) {
        return res.status(400).json({ success: false, message: 'Invalid issue ID.' });
    }

    try {
        const payload = await updateStatusSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const issue = await updateIssueStatus(req.params.issueId, payload.status);
        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found.' });
        }
        return res.status(200).json({
            success: true,
            message: 'Issue status updated successfully.',
            data: issue
        });
    } catch (error) {
        return sendIssueError(res, error, 'updating issue status', 'Failed to update issue status.');
    }
}

export async function resolve(req, res) {
    if (!isValidIssueId(req.params.issueId)) {
        return res.status(400).json({ success: false, message: 'Invalid issue ID.' });
    }

    try {
        const payload = await resolveIssueSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const issue = await resolveIssue(
            req.params.issueId,
            payload.resolutionNote,
            req.user?._id ?? null
        );
        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found.' });
        }
        return res.status(200).json({
            success: true,
            message: 'Issue resolved successfully.',
            data: issue
        });
    } catch (error) {
        return sendIssueError(res, error, 'resolving issue', 'Failed to resolve issue.');
    }
}
