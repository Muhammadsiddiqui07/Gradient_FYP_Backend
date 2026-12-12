import Joi from 'joi';
import mongoose from 'mongoose';
import {
    createAdminQuiz as createAdminQuizRecord,
    deleteAdminQuiz,
    getAdminQuiz,
    listAdminQuizzes,
    updateAdminQuiz
} from '../services/adminQuizzes.js';
import { sendQuizError } from './quizErrors.js';

const optionSchema = Joi.object({
    key: Joi.string().trim().uppercase().pattern(/^[A-F]$/).required(),
    text: Joi.string().trim().min(1).max(500).required()
}).unknown(false);

const questionSchema = Joi.object({
    prompt: Joi.string().trim().min(1).max(2000).required(),
    options: Joi.array().items(optionSchema).min(2).max(6).required(),
    correctOption: Joi.string().trim().uppercase().pattern(/^[A-F]$/).required(),
    marks: Joi.number().positive().max(1000).required()
}).unknown(false).custom((question, helpers) => {
    const optionKeys = question.options.map(option => option.key);
    if (new Set(optionKeys).size !== optionKeys.length) {
        return helpers.error('any.invalid');
    }
    if (!optionKeys.includes(question.correctOption)) {
        return helpers.error('any.invalid');
    }
    return question;
}, 'question answer-key validation');

const quizFields = {
    title: Joi.string().trim().min(1).max(160),
    description: Joi.string().trim().allow('').max(2000),
    subject: Joi.string().trim().min(1).max(100),
    topic: Joi.string().trim().min(1).max(160),
    instructions: Joi.string().trim().allow('').max(2000),
    durationMinutes: Joi.number().integer().min(1).max(600).allow(null),
    passingPercentage: Joi.number().min(0).max(100),
    status: Joi.string().valid('draft', 'published'),
    questions: Joi.array().items(questionSchema).max(100)
};

const createQuizSchema = Joi.object({
    ...quizFields,
    title: quizFields.title.required(),
    subject: quizFields.subject.required(),
    topic: quizFields.topic.required()
}).unknown(false);

const updateQuizSchema = Joi.object(quizFields).min(1).unknown(false);

const listQuerySchema = Joi.object({
    status: Joi.string().valid('draft', 'published'),
    subject: Joi.string().trim().min(1).max(100),
    search: Joi.string().trim().max(160),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
}).unknown(false);

function isValidQuizId(quizId) {
    return mongoose.isValidObjectId(quizId);
}

export async function createQuiz(req, res) {
    try {
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length === 0) {
            return res.status(400).json({
                success: false,
                message: 'A JSON request body is required. Set Body > raw > JSON in Postman.'
            });
        }

        const payload = await createQuizSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const { quiz, notificationDelivery } = await createAdminQuizRecord(
            payload,
            req.user?._id ?? null
        );
        return res.status(201).json({
            success: true,
            message: 'Quiz created successfully.',
            data: quiz,
            ...(notificationDelivery ? { notificationDelivery } : {})
        });
    } catch (error) {
        return sendQuizError(res, error, 'creating quiz', 'Failed to create quiz.');
    }
}

export async function listQuizzes(req, res) {
    try {
        const filters = await listQuerySchema.validateAsync(req.query, {
            abortEarly: false,
            convert: true
        });
        const result = await listAdminQuizzes(filters);
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return sendQuizError(res, error, 'fetching quizzes', 'Failed to fetch quizzes.');
    }
}

export async function getQuizById(req, res) {
    if (!isValidQuizId(req.params.quizId)) {
        return res.status(400).json({ success: false, message: 'Invalid quiz ID.' });
    }

    try {
        const quiz = await getAdminQuiz(req.params.quizId);
        if (!quiz) {
            return res.status(404).json({ success: false, message: 'Quiz not found.' });
        }
        return res.status(200).json({ success: true, data: quiz });
    } catch (error) {
        return sendQuizError(res, error, 'fetching quiz', 'Failed to fetch quiz.');
    }
}

export async function updateQuiz(req, res) {
    if (!isValidQuizId(req.params.quizId)) {
        return res.status(400).json({ success: false, message: 'Invalid quiz ID.' });
    }

    try {
        const payload = await updateQuizSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const result = await updateAdminQuiz(req.params.quizId, payload, req.user?._id ?? null);
        if (!result) {
            return res.status(404).json({ success: false, message: 'Quiz not found.' });
        }
        return res.status(200).json({
            success: true,
            message: 'Quiz updated successfully.',
            data: result.quiz,
            ...(result.notificationDelivery ? {
                notificationDelivery: result.notificationDelivery
            } : {})
        });
    } catch (error) {
        return sendQuizError(res, error, 'updating quiz', 'Failed to update quiz.');
    }
}

export async function removeQuiz(req, res) {
    if (!isValidQuizId(req.params.quizId)) {
        return res.status(400).json({ success: false, message: 'Invalid quiz ID.' });
    }

    try {
        const quiz = await deleteAdminQuiz(req.params.quizId);
        if (!quiz) {
            return res.status(404).json({ success: false, message: 'Quiz not found.' });
        }
        return res.status(200).json({
            success: true,
            message: 'Quiz deleted successfully.'
        });
    } catch (error) {
        return sendQuizError(res, error, 'deleting quiz', 'Failed to delete quiz.');
    }
}
