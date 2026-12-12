import Quiz from '../modal/quiz.js';
import { notifyStudentsAboutPublishedQuiz } from './quizNotifications.js';

export async function createAdminQuiz(payload, adminId) {
    const quiz = await Quiz.create({
        ...payload,
        createdBy: adminId,
        updatedBy: adminId
    });

    const notificationDelivery = quiz.status === 'published'
        ? await notifyStudentsAboutPublishedQuiz(quiz)
        : null;

    return { quiz, notificationDelivery };
}

export async function listAdminQuizzes(filters) {
    const query = {};

    if (filters.status) query.status = filters.status;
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

export async function getAdminQuiz(quizId) {
    return Quiz.findById(quizId).lean();
}

export async function updateAdminQuiz(quizId, payload, adminId) {
    const quiz = await Quiz.findById(quizId);
    if (!quiz) return null;

    const wasPublished = quiz.status === 'published';
    quiz.set(payload);
    quiz.updatedBy = adminId;
    await quiz.save();

    const notificationDelivery = !wasPublished && quiz.status === 'published'
        ? await notifyStudentsAboutPublishedQuiz(quiz)
        : null;

    return { quiz, notificationDelivery };
}

export async function deleteAdminQuiz(quizId) {
    return Quiz.findByIdAndDelete(quizId);
}
