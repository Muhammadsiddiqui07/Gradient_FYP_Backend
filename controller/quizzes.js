import Joi from 'joi';
import mongoose from 'mongoose';
import {
    generateQuizForStudent,
    getPublishedQuiz,
    listPublishedQuizzes
} from '../services/quizzes.js';
import { sendQuizError } from './quizErrors.js';

const generateQuizSchema = Joi.object({
    subject: Joi.string().trim().min(1).max(100),
    topic: Joi.string().trim().min(1).max(160),
    questionCount: Joi.number().integer().min(1).max(20).default(5),
    difficulty: Joi.string().valid('easy', 'medium', 'hard').default('medium')
}).or('subject', 'topic').unknown(false);

const listQuerySchema = Joi.object({
    subject: Joi.string().trim().min(1).max(100),
    search: Joi.string().trim().max(160),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
}).unknown(false);

function serializeQuiz(quiz) {
    return {
        _id: quiz._id,
        title: quiz.title,
        description: quiz.description,
        subject: quiz.subject,
        topic: quiz.topic,
        instructions: quiz.instructions,
        durationMinutes: quiz.durationMinutes,
        passingPercentage: quiz.passingPercentage,
        totalMarks: quiz.totalMarks,
        questions: quiz.questions.map(question => ({
            _id: question._id,
            prompt: question.prompt,
            options: question.options.map(option => ({
                key: option.key,
                text: option.text
            })),
            marks: question.marks
        }))
    };
}

export async function listPublished(req, res) {
    try {
        const filters = await listQuerySchema.validateAsync(req.query, {
            abortEarly: false,
            convert: true
        });
        const result = await listPublishedQuizzes(filters, req.user._id);
        return res.status(200).json({
            success: true,
            ...result,
            data: result.data.map(serializeQuiz)
        });
    } catch (error) {
        return sendQuizError(res, error, 'fetching published quizzes', 'Failed to fetch quizzes.');
    }
}

export async function getPublishedById(req, res) {
    if (!mongoose.isValidObjectId(req.params.quizId)) {
        return res.status(400).json({ success: false, message: 'Invalid quiz ID.' });
    }

    try {
        const quiz = await getPublishedQuiz(req.params.quizId, req.user._id);
        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: 'Published quiz not found.'
            });
        }
        return res.status(200).json({
            success: true,
            data: serializeQuiz(quiz)
        });
    } catch (error) {
        return sendQuizError(res, error, 'fetching published quiz', 'Failed to fetch quiz.');
    }
}

export async function generateAIQuiz(req, res) {
    try {
        const payload = await generateQuizSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const token = req.headers.authorization.split(' ')[1];
        const quiz = await generateQuizForStudent(payload, req.user._id, token);

        return res.status(201).json({
            success: true,
            message: 'AI quiz generated successfully.',
            data: serializeQuiz(quiz)
        });
    } catch (error) {
        if (error.response) {
            return res.status(error.response.status).json({
                success: false,
                message: error.response.data?.detail || 'AI quiz generation failed.'
            });
        }
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message || 'AI quiz generation failed.'
            });
        }
        return sendQuizError(res, error, 'generating AI quiz', 'Failed to generate quiz.');
    }
}
