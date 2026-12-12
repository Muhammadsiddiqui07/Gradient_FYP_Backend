import QuizServiceError from '../services/quizServiceError.js';

export function sendQuizError(res, error, operation, fallbackMessage) {
    if (error instanceof QuizServiceError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message
        });
    }

    if (error.isJoi || error.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    console.error(`Error ${operation}:`, error);
    return res.status(500).json({
        success: false,
        message: fallbackMessage
    });
}
