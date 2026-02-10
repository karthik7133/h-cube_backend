const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { validateMongoId, handleValidationErrors } = require('../utils/validators');
const visitorController = require('../controllers/visitorController');

// All routes require authentication
router.use(authenticateToken);

// Student routes
router.post('/', visitorController.addVisitor);
router.get('/my', visitorController.getMyVisitors);
router.put('/:id/checkout',
  validateMongoId('id'),
  handleValidationErrors,
  visitorController.checkoutVisitor
);

// Admin routes
router.get('/active/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  visitorController.getActiveVisitors
);

router.get('/overstaying/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  visitorController.getOverstayingVisitors
);

router.get('/hostel/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  visitorController.getHostelVisitors
);

router.get('/stats/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  visitorController.getVisitorStats
);

router.put('/:id/approve',
  authorizeRoles('admin'),
  validateMongoId('id'),
  handleValidationErrors,
  visitorController.approveVisitor
);

// Common routes
router.get('/:id',
  validateMongoId('id'),
  handleValidationErrors,
  visitorController.getVisitorById
);

router.get('/search/:phone',
  visitorController.searchVisitorByPhone
);

module.exports = router;
