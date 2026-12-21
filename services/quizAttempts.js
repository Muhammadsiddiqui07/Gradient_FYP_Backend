import Quiz from '../modal/quiz.js';
import QuizAttempt from '../modal/quizAttempt.js';
import QuizServiceError from './quizServiceError.js';

export async function submitQuizAttempt(quizId, answers, studentId) {
    const quiz = await Quiz.findOne({
        _id: quizId,
        status: 'published',
        $or: [{ ownerId: null }, { ownerId: studentId }]
    }).lean();

    if (!quiz) {
        throw new QuizServiceError(404, 'Published quiz not found.');
    }

    const questionById = new Map(
        quiz.questions.map(question => [String(question._id).toLowerCase(), question])
    );
    const submittedAnswers = new Map();

    for (const answer of answers) {
        const questionId = answer.questionId.toLowerCase();
        const question = questionById.get(questionId);

        if (!question) {
            throw new QuizServiceError(400, `Question ${questionId} does not belong to this quiz.`);
        }
        if (submittedAnswers.has(questionId)) {
            throw new QuizServiceError(400, `Question ${questionId} was answered more than once.`);
        }
        if (!question.options.some(option => option.key === answer.selectedOption)) {
            throw new QuizServiceError(400, `Selected option is invalid for question ${questionId}.`);
        }

        submittedAnswers.set(questionId, answer.selectedOption);
    }

    let obtainedMarks = 0;
    let correctCount = 0;
    let unansweredCount = 0;

    const questions = quiz.questions.map(question => {
        const selectedOption = submittedAnswers.get(String(question._id).toLowerCase()) ?? null;
        const isCorrect = selectedOption === question.correctOption;
        const awardedMarks = isCorrect ? question.marks : 0;

        if (selectedOption === null) unansweredCount += 1;
        if (isCorrect) correctCount += 1;
        obtainedMarks += awardedMarks;

        return {
            questionId: question._id,
            prompt: question.prompt,
            options: question.options.map(option => ({
                key: option.key,
                text: option.text
            })),
            selectedOption,
            correctOption: question.correctOption,
            marks: question.marks,
            isCorrect,
            awardedMarks
        };
    });

    const percentage = Number(((obtainedMarks / quiz.totalMarks) * 100).toFixed(2));
    const passed = percentage >= quiz.passingPercentage;

    return QuizAttempt.create({
        studentId,
        quizId: quiz._id,
        quizTitle: quiz.title,
        subject: quiz.subject,
        topic: quiz.topic,
        passingPercentage: quiz.passingPercentage,
        totalMarks: quiz.totalMarks,
        obtainedMarks,
        percentage,
        passed,
        correctCount,
        incorrectCount: questions.length - correctCount - unansweredCount,
        unansweredCount,
        questions,
        status: 'graded',
        gradedAt: new Date()
    });
}

export async function listStudentQuizAttempts(studentId, filters) {
    const query = { studentId };
    const skip = (filters.page - 1) * filters.limit;
    const [attempts, total] = await Promise.all([
        QuizAttempt.find(query)
            .select('quizId quizTitle subject topic status totalMarks obtainedMarks percentage passed correctCount incorrectCount unansweredCount passingPercentage submittedAt gradedAt')
            .sort({ submittedAt: -1 })
            .skip(skip)
            .limit(filters.limit)
            .lean(),
        QuizAttempt.countDocuments(query)
    ]);

    return {
        total,
        page: filters.page,
        limit: filters.limit,
        data: attempts
    };
}

export async function getStudentQuizAttempt(attemptId, studentId) {
    return QuizAttempt.findOne({
        _id: attemptId,
        studentId
    }).lean();
}
