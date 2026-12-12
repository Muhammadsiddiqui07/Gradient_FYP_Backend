export default class IssueServiceError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.name = 'IssueServiceError';
        this.statusCode = statusCode;
    }
}
