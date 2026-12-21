import Quiz from '../modal/quiz.js';
import pythonApi from './pythonApi.js';

export async function listPublishedQuizzes(filters, studentId) {
    const query = {
        status: 'published',
        $or: [{ ownerId: null }, { ownerId: studentId }]
    };

    if (filters.subject) query.subject = filters.subject;
    if (filters.search) {
        const escapedSearch = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.title = { $regex: escapedSearch, $options: 'i' };
    }

    const skip = (filters.page - 1) * filters.limit;
    const [quizzes, total] = await Promise.all([
        Quiz.find(query)
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(filters.limit)
            .lean(),
        Quiz.countDocuments(query)
    ]);

    return {
        total,
        page: filters.page,
        limit: filters.limit,
        data: quizzes
    };
}

export async function getPublishedQuiz(quizId, studentId) {
    return Quiz.findOne({
        _id: quizId,
        status: 'published',
        $or: [{ ownerId: null }, { ownerId: studentId }]
    }).lean();
}

export async function generateQuizForStudent(request, studentId, token) {
    const response = await pythonApi.post(
        '/api/quiz/generate',
        {
            subject: request.subject,
            topic: request.topic,
            question_count: request.questionCount,
            difficulty: request.difficulty
        },
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    const subject = request.subject || 'General';
    const topic = request.topic || 'General';
    const quizName = [request.subject, request.topic].filter(Boolean).join(' - ') || 'General';

    return Quiz.create({
        title: `AI ${quizName} Quiz`.slice(0, 160),
        description: 'AI-generated practice quiz.',
        instructions: 'Select one answer for each question.',
        subject,
        topic,
        status: 'published',
        ownerId: studentId,
        questions: response.data.questions
    });
}
