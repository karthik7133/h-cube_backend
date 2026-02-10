const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles, authorizeResourceAccess } = require('../middlewares/auth');
const { complaintLimiter } = require('../middlewares/rateLimiter');
const { validateComplaint, handleValidationErrors, validateMongoId } = require('../utils/validators');
const complaintController = require('../controllers/complaintController');

const upload = require('../middlewares/upload');

// All routes require authentication
router.use(authenticateToken);

// Student routes
router.post('/',
  complaintLimiter,
  upload.uploadComplaintImages,
  validateComplaint,
  handleValidationErrors,
  complaintController.createComplaint
);

router.get('/my', complaintController.getMyComplaints);
router.get('/my/:id',
  validateMongoId('id'),
  handleValidationErrors,
  complaintController.getMyComplaintById
);

// Admin routes
router.get('/hostel/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  complaintController.getHostelComplaints
);

router.put('/:id/assign',
  authorizeRoles('admin'),
  validateMongoId('id'),
  handleValidationErrors,
  complaintController.assignComplaint
);

router.put('/:id/status',
  authorizeRoles('admin', 'staff'),
  validateMongoId('id'),
  handleValidationErrors,
  complaintController.updateComplaintStatus
);

router.get('/pending',
  authorizeRoles('admin'),
  complaintController.getPendingComplaints
);

router.get('/stats/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  complaintController.getComplaintStats
);

// Staff routes
router.get('/assigned',
  authorizeRoles('staff'),
  complaintController.getAssignedComplaints
);

router.put('/:id/notes',
  authorizeRoles('staff'),
  validateMongoId('id'),
  handleValidationErrors,
  complaintController.updateStaffNotes
);

// Common routes
router.get('/:id',
  validateMongoId('id'),
  handleValidationErrors,
  complaintController.getComplaintById
);

module.exports = router;
