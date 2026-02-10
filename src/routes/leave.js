const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { validateLeaveRequest, validateMongoId, handleValidationErrors } = require('../utils/validators');
const leaveController = require('../controllers/leaveController');

const upload = require('../middlewares/upload');

// All routes require authentication
router.use(authenticateToken);

// Student routes
router.post('/apply',
  upload.uploadDocuments,
  validateLeaveRequest,
  handleValidationErrors,
  leaveController.applyLeave
);

router.get('/my', leaveController.getMyLeaves);
router.get('/my/:id',
  validateMongoId('id'),
  handleValidationErrors,
  leaveController.getMyLeaveById
);

router.put('/:id/cancel',
  validateMongoId('id'),
  handleValidationErrors,
  leaveController.cancelLeave
);

// Admin routes
router.get('/pending',
  authorizeRoles('admin'),
  leaveController.getPendingLeaves
);

router.get('/hostel/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  leaveController.getHostelLeaves
);

router.put('/:id/approve',
  authorizeRoles('admin'),
  validateMongoId('id'),
  handleValidationErrors,
  leaveController.approveLeave
);

router.put('/:id/reject',
  authorizeRoles('admin'),
  validateMongoId('id'),
  handleValidationErrors,
  leaveController.rejectLeave
);

router.get('/stats/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  leaveController.getLeaveStats
);

// Common routes
router.get('/:id',
  validateMongoId('id'),
  handleValidationErrors,
  leaveController.getLeaveById
);

module.exports = router;
