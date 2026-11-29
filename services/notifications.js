import express from 'express';
import mongoose from 'mongoose';
import Notification from '../modal/notification.js';
import VerifyToken from '../middleware/index.js';

const router = express.Router();

/**
 * Route: GET /api/notifications
 * Purpose: Fetch notifications and unread count for the authenticated user
 */
router.get('/', VerifyToken, async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Invalid user token'
            });
        }

        const parsedLimit = Number.parseInt(req.query.limit, 10);
        const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
            ? Math.min(parsedLimit, 100)
            : 50;

        const parsedPage = Number.parseInt(req.query.page, 10);
        const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
        const skip = (page - 1) * limit;

        const [notifications, unreadCount] = await Promise.all([
            Notification.find({ userId })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Notification.countDocuments({ userId, isRead: false })
        ]);

        return res.status(200).json({
            success: true,
            notifications,
            unreadCount
        });
    } catch (err) {
        console.error('Error fetching notifications:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch notifications',
            error: err.message
        });
    }
});

/**
 * Route: PATCH /api/notifications/read-all
 * Purpose: Mark all unread notifications as read for the authenticated user
 */
router.patch('/read-all', VerifyToken, async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Invalid user token'
            });
        }

        const result = await Notification.updateMany(
            { userId, isRead: false },
            { $set: { isRead: true } }
        );

        return res.status(200).json({
            success: true,
            message: 'All notifications marked as read',
            modifiedCount: result.modifiedCount ?? 0,
            unreadCount: 0
        });
    } catch (err) {
        console.error('Error marking all notifications as read:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to mark all notifications as read',
            error: err.message
        });
    }
});

/**
 * Route: PATCH /api/notifications/:id/read
 * Purpose: Mark a single notification as read for the authenticated user
 */
router.patch('/:id/read', VerifyToken, async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Invalid user token'
            });
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid notification ID'
            });
        }

        const notification = await Notification.findOneAndUpdate(
            { _id: id, userId },
            { $set: { isRead: true } },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        const unreadCount = await Notification.countDocuments({ userId, isRead: false });

        return res.status(200).json({
            success: true,
            message: 'Notification marked as read',
            notification,
            unreadCount
        });
    } catch (err) {
        console.error('Error marking notification as read:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to mark notification as read',
            error: err.message
        });
    }
});

export default router;
