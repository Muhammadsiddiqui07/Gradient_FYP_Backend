import mongoose from 'mongoose';
import QuizAttempt from '../modal/quizAttempt.js';
import User from '../modal/user.js';
import QuizServiceError from './quizServiceError.js';

function getDateFilter(filters, defaultRangeDays = 0) {
    const dateFilter = {};
    const rangeEnd = filters.toDate
        ? new Date(`${filters.toDate}T23:59:59.999Z`)
        : new Date();

    if (filters.fromDate) {
        dateFilter.$gte = new Date(`${filters.fromDate}T00:00:00.000Z`);
    } else if (defaultRangeDays > 0) {
        const from = new Date(rangeEnd);
        from.setUTCHours(0, 0, 0, 0);
        from.setUTCDate(from.getUTCDate() - defaultRangeDays + 1);
        dateFilter.$gte = from;
    }

    if (filters.toDate) {
        dateFilter.$lte = rangeEnd;
    } else if (defaultRangeDays > 0) {
        dateFilter.$lte = rangeEnd;
    }

    return Object.keys(dateFilter).length ? { submittedAt: dateFilter } : {};
}

function buildBaseMatch(filters, defaultRangeDays = 0) {
    const match = getDateFilter(filters, defaultRangeDays);
    if (filters.subject) match.subject = filters.subject;
    return match;
}

function buildGradedMatch(filters, defaultRangeDays = 0) {
    return {
        ...buildBaseMatch(filters, defaultRangeDays),
        status: 'graded'
    };
}

function rounded(value) {
    return value === null || value === undefined ? null : Number(value.toFixed(2));
}

function calculatePassRate(passedAttempts, totalAttempts) {
    return totalAttempts === 0 ? 0 : rounded((passedAttempts / totalAttempts) * 100);
}

async function getSummary(match) {
    const [summary] = await QuizAttempt.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                totalAttempts: { $sum: 1 },
                passedAttempts: { $sum: { $cond: ['$passed', 1, 0] } },
                failedAttempts: { $sum: { $cond: ['$passed', 0, 1] } },
                averagePercentage: { $avg: '$percentage' },
                averageMarks: { $avg: '$obtainedMarks' }
            }
        }
    ]);

    return summary ?? {
        totalAttempts: 0,
        passedAttempts: 0,
        failedAttempts: 0,
        averagePercentage: null,
        averageMarks: null
    };
}

async function countUngradedAttempts(filters) {
    return QuizAttempt.countDocuments({
        ...buildBaseMatch(filters),
        status: 'submitted'
    });
}

export async function getAnalyticsOverview(filters) {
    const match = buildGradedMatch(filters);
    const [summary, studentIds, ungradedAttempts] = await Promise.all([
        getSummary(match),
        QuizAttempt.distinct('studentId', match),
        countUngradedAttempts(filters)
    ]);

    return {
        totalAttempts: summary.totalAttempts,
        passedAttempts: summary.passedAttempts,
        failedAttempts: summary.failedAttempts,
        passRate: calculatePassRate(summary.passedAttempts, summary.totalAttempts),
        averagePercentage: rounded(summary.averagePercentage),
        averageMarks: rounded(summary.averageMarks),
        studentsWithAttempts: studentIds.length,
        ungradedAttempts
    };
}

export async function getPerformanceTrend(filters) {
    const intervalFormats = {
        day: '%Y-%m-%d',
        week: '%Y-%U',
        month: '%Y-%m'
    };
    const match = buildGradedMatch(filters, 30);
    const rows = await QuizAttempt.aggregate([
        { $match: match },
        {
            $group: {
                _id: {
                    $dateToString: {
                        format: intervalFormats[filters.interval],
                        date: '$submittedAt',
                        timezone: 'UTC'
                    }
                },
                attemptCount: { $sum: 1 },
                passedAttempts: { $sum: { $cond: ['$passed', 1, 0] } },
                failedAttempts: { $sum: { $cond: ['$passed', 0, 1] } },
                averagePercentage: { $avg: '$percentage' }
            }
        },
        { $sort: { _id: 1 } }
    ]);

    return rows.map(row => ({
        period: row._id,
        attemptCount: row.attemptCount,
        passedAttempts: row.passedAttempts,
        failedAttempts: row.failedAttempts,
        passRate: calculatePassRate(row.passedAttempts, row.attemptCount),
        averagePercentage: rounded(row.averagePercentage)
    }));
}

export async function getSubjectPerformance(filters) {
    const rows = await QuizAttempt.aggregate([
        { $match: buildGradedMatch(filters) },
        {
            $group: {
                _id: '$subject',
                attemptCount: { $sum: 1 },
                passedAttempts: { $sum: { $cond: ['$passed', 1, 0] } },
                failedAttempts: { $sum: { $cond: ['$passed', 0, 1] } },
                averagePercentage: { $avg: '$percentage' },
                averageMarks: { $avg: '$obtainedMarks' }
            }
        },
        { $sort: { averagePercentage: -1, _id: 1 } }
    ]);

    return rows.map(row => ({
        subject: row._id,
        attemptCount: row.attemptCount,
        passedAttempts: row.passedAttempts,
        failedAttempts: row.failedAttempts,
        passRate: calculatePassRate(row.passedAttempts, row.attemptCount),
        averagePercentage: rounded(row.averagePercentage),
        averageMarks: rounded(row.averageMarks)
    }));
}

export async function getPassRate(filters) {
    const [summary, ungradedAttempts] = await Promise.all([
        getSummary(buildGradedMatch(filters)),
        countUngradedAttempts(filters)
    ]);

    return {
        totalAttempts: summary.totalAttempts,
        passedAttempts: summary.passedAttempts,
        failedAttempts: summary.failedAttempts,
        passRate: calculatePassRate(summary.passedAttempts, summary.totalAttempts),
        ungradedAttempts
    };
}

export async function getWeakStudents(filters, limit) {
    const rows = await QuizAttempt.aggregate([
        { $match: buildGradedMatch(filters) },
        {
            $group: {
                _id: '$studentId',
                attemptCount: { $sum: 1 },
                passedAttempts: { $sum: { $cond: ['$passed', 1, 0] } },
                failedAttempts: { $sum: { $cond: ['$passed', 0, 1] } },
                averagePercentage: { $avg: '$percentage' },
                lastAttemptAt: { $max: '$submittedAt' }
            }
        },
        { $sort: { averagePercentage: 1, attemptCount: -1 } },
        { $limit: limit }
    ]);

    if (rows.length === 0) return [];

    const users = await User.find({
        _id: { $in: rows.map(row => row._id) }
    }).select('firstName lastName email').lean();
    const usersById = new Map(users.map(user => [String(user._id), user]));

    return rows.map(row => {
        const student = usersById.get(String(row._id));
        return {
            student: student ? {
                _id: student._id,
                firstName: student.firstName,
                lastName: student.lastName,
                email: student.email
            } : null,
            attemptCount: row.attemptCount,
            passedAttempts: row.passedAttempts,
            failedAttempts: row.failedAttempts,
            averagePercentage: rounded(row.averagePercentage),
            lastAttemptAt: row.lastAttemptAt
        };
    });
}

export async function getStudentPerformance(studentId, filters) {
    const student = await User.findById(studentId)
        .select('firstName lastName email')
        .lean();

    if (!student) {
        throw new QuizServiceError(404, 'Student not found.');
    }

    const studentObjectId = new mongoose.Types.ObjectId(studentId);
    const match = {
        ...buildGradedMatch(filters),
        studentId: studentObjectId
    };
    const [summary, subjects, recentAttempts, ungradedAttempts] = await Promise.all([
        getSummary(match),
        QuizAttempt.aggregate([
            { $match: match },
            {
                $group: {
                    _id: '$subject',
                    attemptCount: { $sum: 1 },
                    passedAttempts: { $sum: { $cond: ['$passed', 1, 0] } },
                    failedAttempts: { $sum: { $cond: ['$passed', 0, 1] } },
                    averagePercentage: { $avg: '$percentage' },
                    averageMarks: { $avg: '$obtainedMarks' }
                }
            },
            { $sort: { averagePercentage: -1, _id: 1 } }
        ]),
        QuizAttempt.find(match)
            .select('quizId quizTitle subject topic obtainedMarks totalMarks percentage passed correctCount incorrectCount unansweredCount submittedAt')
            .sort({ submittedAt: -1 })
            .limit(20)
            .lean(),
        QuizAttempt.countDocuments({
            ...buildBaseMatch(filters),
            studentId: studentObjectId,
            status: 'submitted'
        })
    ]);

    return {
        student,
        summary: {
            totalAttempts: summary.totalAttempts,
            passedAttempts: summary.passedAttempts,
            failedAttempts: summary.failedAttempts,
            passRate: calculatePassRate(summary.passedAttempts, summary.totalAttempts),
            averagePercentage: rounded(summary.averagePercentage),
            averageMarks: rounded(summary.averageMarks),
            ungradedAttempts
        },
        subjects: subjects.map(row => ({
            subject: row._id,
            attemptCount: row.attemptCount,
            passedAttempts: row.passedAttempts,
            failedAttempts: row.failedAttempts,
            passRate: calculatePassRate(row.passedAttempts, row.attemptCount),
            averagePercentage: rounded(row.averagePercentage),
            averageMarks: rounded(row.averageMarks)
        })),
        recentAttempts
    };
}
