import Joi from 'joi';
import mongoose from 'mongoose';
import {
    createStudentIssue,
    getStudentIssue,
    listStudentIssues
} from '../services/issues.js';
import { sendIssueError } from './issueErrors.js';

const issueCategories = ['quiz', 'account', 'ai_response', 'technical', 'other'];
const issueStatuses = ['open', 'assigned', 'in_progress', 'resolved', 'closed'];

const createIssueSchema = Joi.object({
    title: Joi.string().trim().min(3).max(160).required(),
    description: Joi.string().trim().min(5).max(5000).required(),
    category: Joi.string().valid(...issueCategories).required(),
    priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium')
}).unknown(false);

const listIssuesSchema = Joi.object({
    status: Joi.string().valid(...issueStatuses),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
}).unknown(false);

export async function create(req, res) {
    try {
        const payload = await createIssueSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const issue = await createStudentIssue(payload, req.user._id);
        return res.status(201).json({
            success: true,
            message: 'Issue submitted successfully.',
            data: issue
        });
    } catch (error) {
        return sendIssueError(res, error, 'creating student issue', 'Failed to submit issue.');
    }
}

export async function listMine(req, res) {
    try {
        const filters = await listIssuesSchema.validateAsync(req.query, {
            abortEarly: false,
            convert: true
        });
        const result = await listStudentIssues(req.user._id, filters);
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return sendIssueError(res, error, 'fetching student issues', 'Failed to fetch issues.');
    }
}

export async function getMineById(req, res) {
    if (!mongoose.isValidObjectId(req.params.issueId)) {
        return res.status(400).json({ success: false, message: 'Invalid issue ID.' });
    }

    try {
        const issue = await getStudentIssue(req.params.issueId, req.user._id);
        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found.' });
        }
        return res.status(200).json({ success: true, data: issue });
    } catch (error) {
        return sendIssueError(res, error, 'fetching student issue', 'Failed to fetch issue.');
    }
}
