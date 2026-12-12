import Joi from 'joi';
import mongoose from 'mongoose';
import {
    getStudentQuizAttempt,
    listStudentQuizAttempts,
    submitQuizAttempt
} from '../services/quizAttempts.js';
import { sendQuizError } from './quizErrors.js';

const submitAttemptSchema = Joi.object({
    quizId: Joi.string().hex().length(24).required(),
    answers: Joi.array().items(Joi.object({
        questionId: Joi.string().hex().length(24).required(),
        selectedOption: Joi.string().trim().uppercase().pattern(/^[A-F]$/).required()
    }).unknown(false)).max(100).default([])
}).unknown(false);

const listQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
}).unknown(false);

function serializeAttempt(attempt) {
    return {
        _id: attempt._id,
        quizId: attempt.quizId,
        quizTitle: attempt.quizTitle,
        subject: attempt.subject,
        topic: attempt.topic,
        passingPercentage: attempt.passingPercentage,
        totalMarks: attempt.totalMarks,
        obtainedMarks: attempt.obtainedMarks,
        percentage: attempt.percentage,
        passed: attempt.passed,
        correctCount: attempt.correctCount,
        incorrectCount: attempt.incorrectCount,
        unansweredCount: attempt.unansweredCount,
        status: attempt.status,
        submittedAt: attempt.submittedAt,
        gradedAt: attempt.gradedAt,
        questions: attempt.questions.map(question => {
            const result = {
                questionId: question.questionId,
                prompt: question.prompt,
                options: question.options,
                selectedOption: question.selectedOption,
                marks: question.marks
            };
            if (attempt.status === 'graded') {
                result.correctOption = question.correctOption;
                result.isCorrect = question.isCorrect;
                result.awardedMarks = question.awardedMarks;
            }
            return result;
        })
    };
}

export async function submit(req, res) {
    try {
        const payload = await submitAttemptSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const attempt = await submitQuizAttempt(
            payload.quizId,
            payload.answers,
            req.user._id
        );

        return res.status(201).json({
            success: true,
            message: 'Quiz attempt submitted successfully.',
            data: {
                attemptId: attempt._id,
                quizId: attempt.quizId,
                quizTitle: attempt.quizTitle,
                status: attempt.status,
                submittedAt: attempt.submittedAt,
                obtainedMarks: attempt.obtainedMarks,
                totalMarks: attempt.totalMarks,
                percentage: attempt.percentage,
                passed: attempt.passed,
                correctCount: attempt.correctCount,
                incorrectCount: attempt.incorrectCount,
                unansweredCount: attempt.unansweredCount
            }
        });
    } catch (error) {
        return sendQuizError(res, error, 'submitting quiz attempt', 'Failed to submit quiz attempt.');
    }
}

export async function listMine(req, res) {
    try {
        const filters = await listQuerySchema.validateAsync(req.query, {
            abortEarly: false,
            convert: true
        });
        const result = await listStudentQuizAttempts(req.user._id, filters);
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return sendQuizError(res, error, 'fetching student quiz attempts', 'Failed to fetch quiz attempts.');
    }
}

export async function getMineById(req, res) {
    if (!mongoose.isValidObjectId(req.params.attemptId)) {
        return res.status(400).json({ success: false, message: 'Invalid attempt ID.' });
    }

    try {
        const attempt = await getStudentQuizAttempt(req.params.attemptId, req.user._id);
        if (!attempt) {
            return res.status(404).json({
                success: false,
                message: 'Quiz attempt not found.'
            });
        }
        return res.status(200).json({
            success: true,
            data: serializeAttempt(attempt)
        });
    } catch (error) {
        return sendQuizError(res, error, 'fetching quiz attempt', 'Failed to fetch quiz attempt.');
    }
}
