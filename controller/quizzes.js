import Joi from 'joi';
import mongoose from 'mongoose';
import { getPublishedQuiz, listPublishedQuizzes } from '../services/quizzes.js';
import { sendQuizError } from './quizErrors.js';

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
        const result = await listPublishedQuizzes(filters);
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
        const quiz = await getPublishedQuiz(req.params.quizId);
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
