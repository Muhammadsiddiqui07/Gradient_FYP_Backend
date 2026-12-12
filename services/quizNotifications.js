import Notification from '../modal/notification.js';
import User from '../modal/user.js';
import { sendMulticastNotification } from './notificationService.js';

function getDeliveryError(stage, error) {
    console.error(`Quiz-published notification ${stage} failed:`, error);
    return {
        status: 'failed',
        stage,
        message: error.message
    };
}

export async function notifyStudentsAboutPublishedQuiz(quiz) {
    let users;
    try {
        users = await User.find({}).select('_id fcmToken').lean();
    } catch (error) {
        return getDeliveryError('recipient_lookup', error);
    }

    if (users.length === 0) {
        return {
            status: 'no_students',
            savedCount: 0,
            recipientCount: 0
        };
    }

    const title = `New ${quiz.subject} quiz available`;
    const body = `${quiz.title} is ready. Attempt it now.`;
    const data = {
        type: 'quiz_published',
        quizId: String(quiz._id),
        subject: quiz.subject,
        topic: quiz.topic
    };

    const notificationDocs = users.map(user => ({
        userId: user._id,
        title,
        body,
        type: 'quiz_published',
        data,
        isRead: false
    }));

    try {
        await Notification.insertMany(notificationDocs);
    } catch (error) {
        return getDeliveryError('inbox_save', error);
    }

    const tokens = users
        .map(user => user.fcmToken)
        .filter(token => typeof token === 'string' && token.trim() !== '');

    if (tokens.length === 0) {
        return {
            status: 'inbox_saved_no_active_tokens',
            savedCount: users.length,
            recipientCount: 0
        };
    }

    const pushResult = await sendMulticastNotification({
        tokens,
        title,
        body,
        data
    });

    if (!pushResult.success) {
        return {
            status: 'inbox_saved_push_failed',
            savedCount: users.length,
            recipientCount: tokens.length,
            pushMessage: pushResult.message || pushResult.error || 'Push delivery failed.'
        };
    }

    return {
        status: pushResult.failureCount > 0 ? 'partially_sent' : 'sent',
        savedCount: users.length,
        recipientCount: tokens.length,
        successCount: pushResult.successCount,
        failureCount: pushResult.failureCount
    };
}
