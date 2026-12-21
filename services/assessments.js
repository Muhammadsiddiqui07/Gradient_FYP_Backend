import pythonApi from './pythonApi.js';

const getHeaders = (token, userId) => ({
    Authorization: `Bearer ${token}`,
    'X-Session-ID': userId
});

export const evaluateAssessment = async (assessment, token, userId) => {
    const response = await pythonApi.post(
        '/api/assessments/evaluate',
        assessment,
        { headers: getHeaders(token, userId) }
    );
    return response.data;
};

export const getAssessmentHistory = async (token, userId, subject) => {
    const response = await pythonApi.get('/api/assessments/history', {
        headers: getHeaders(token, userId),
        params: subject ? { subject } : {}
    });
    return response.data;
};

export const getAssessmentProgress = async (token, userId, subject) => {
    const response = await pythonApi.get('/api/assessments/progress', {
        headers: getHeaders(token, userId),
        params: subject ? { subject } : {}
    });
    return response.data;
};
