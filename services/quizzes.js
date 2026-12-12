import Quiz from '../modal/quiz.js';

export async function listPublishedQuizzes(filters) {
    const query = { status: 'published' };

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

export async function getPublishedQuiz(quizId) {
    return Quiz.findOne({
        _id: quizId,
        status: 'published'
    }).lean();
}
