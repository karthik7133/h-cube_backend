const { Notification, User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');

// Get current user's notifications
const getMyNotifications = async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const skip = (page - 1) * limit;

        const notifications = await Notification.find({ recipient: req.user._id })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Notification.countDocuments({ recipient: req.user._id });

        ApiResponse.success(res, {
            notifications,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        logger.error('Get notifications error:', error);
        ApiResponse.error(res, 'Failed to get notifications');
    }
};

// Mark a single notification as read
const markAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        const notification = await Notification.findOneAndUpdate(
            { _id: id, recipient: req.user._id },
            { readStatus: true },
            { new: true }
        );

        if (!notification) {
            return ApiResponse.notFound(res, 'Notification not found');
        }

        ApiResponse.success(res, { notification }, 'Notification marked as read');
    } catch (error) {
        logger.error('Mark as read error:', error);
        ApiResponse.error(res, 'Failed to update notification');
    }
};

// Mark all notifications as read
const markAllAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            { recipient: req.user._id, readStatus: false },
            { readStatus: true }
        );

        ApiResponse.success(res, null, 'All notifications marked as read');
    } catch (error) {
        logger.error('Mark all as read error:', error);
        ApiResponse.error(res, 'Failed to update notifications');
    }
};

// Update FCM token for the user
const updateFcmToken = async (req, res) => {
    try {
        const { fcmToken } = req.body;
        if (!fcmToken) {
            return ApiResponse.error(res, 'FCM token is required', 400);
        }

        await User.findByIdAndUpdate(req.user._id, { fcmToken });

        ApiResponse.success(res, null, 'FCM token updated successfully');
    } catch (error) {
        logger.error('Update FCM token error:', error);
        ApiResponse.error(res, 'Failed to update FCM token');
    }
};

module.exports = {
    getMyNotifications,
    markAsRead,
    markAllAsRead,
    updateFcmToken,
};
