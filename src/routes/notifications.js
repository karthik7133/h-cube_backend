const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/auth');
const notificationController = require('../controllers/notificationController');

// All notification routes are protected
router.use(authenticateToken);

router.get('/', notificationController.getMyNotifications);
router.patch('/:id/read', notificationController.markAsRead);
router.patch('/read-all', notificationController.markAllAsRead);
router.post('/token', notificationController.updateFcmToken);

module.exports = router;
