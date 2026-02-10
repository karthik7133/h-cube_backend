const { admin } = require('../config/firebase');
const { Notification, User } = require('../models');
const logger = require('../utils/logger');

/**
 * Send a push notification and create a database record
 * @param {string} userId - Recipient ID
 * @param {object} payload - { title, message, type, data }
 */
const sendNotification = async (userId, payload) => {
  const { title, message, type, data } = payload;

  try {
    // 1. Create database record
    const notification = await Notification.create({
      recipient: userId,
      title,
      message,
      type,
      data,
    });

    // 2. Fetch user's FCM token
    const user = await User.findById(userId).select('fcmToken');

    if (user && user.fcmToken && admin.apps.length > 0) {
      const messagePayload = {
        token: user.fcmToken,
        notification: {
          title,
          body: message,
        },
        data: {
          type: type || 'system',
          ...data,
        },
      };

      // 3. Send via Firebase
      await admin.messaging().send(messagePayload);
      logger.info(`✅ [NOTIFICATION] Push sent to user ${userId}`);
    } else if (!user?.fcmToken) {
      logger.info(`ℹ️ [NOTIFICATION] No FCM token found for user ${userId}, skip push`);
    }

    return notification;
  } catch (error) {
    logger.error(`❌ [NOTIFICATION] Error sending to ${userId}:`, error);
    // Don't throw - notification record is already created even if push fails
  }
};

module.exports = {
  sendNotification,
};
