export default class QuizServiceError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.name = 'QuizServiceError';
        this.statusCode = statusCode;
    }
}
