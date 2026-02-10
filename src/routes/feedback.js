const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { validateMessFeedback, validateMongoId, handleValidationErrors } = require('../utils/validators');
const feedbackController = require('../controllers/feedbackController');

const upload = require('../middlewares/upload');

// All routes require authentication
router.use(authenticateToken);

// Student routes
router.post('/',
  upload.uploadFoodImages,
  validateMessFeedback,
  handleValidationErrors,
  feedbackController.submitFeedback
);

router.get('/my', feedbackController.getMyFeedbacks);
router.get('/my/today', feedbackController.getMyTodayFeedback);

// Admin routes
router.get('/analytics/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  feedbackController.getFeedbackAnalytics
);

router.get('/trends/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  feedbackController.getFeedbackTrends
);

router.get('/hostel/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  feedbackController.getHostelFeedbacks
);

router.get('/reports/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  feedbackController.getFeedbackReports
);

// Common routes
router.get('/daily/:hostelId/:date',
  validateMongoId('hostelId'),
  handleValidationErrors,
  feedbackController.getDailyFeedback
);

router.get('/meal/:hostelId/:mealType',
  validateMongoId('hostelId'),
  handleValidationErrors,
  feedbackController.getMealFeedback
);

module.exports = router;
