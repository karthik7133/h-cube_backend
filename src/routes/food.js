const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { foodClaimLimiter } = require('../middlewares/rateLimiter');
const { validateExcessFood, validateMongoId, handleValidationErrors } = require('../utils/validators');
const foodController = require('../controllers/foodController');

// All routes require authentication
router.use(authenticateToken);

// Public routes (for all authenticated users)
router.get('/available', foodController.getAvailableFood);
router.get('/expiring-soon', foodController.getExpiringSoon);
router.get('/:id',
  validateMongoId('id'),
  handleValidationErrors,
  foodController.getFoodById
);

// Admin routes
router.post('/',
  authorizeRoles('admin'),
  validateExcessFood,
  handleValidationErrors,
  foodController.addExcessFood
);

router.get('/hostel/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  foodController.getHostelFood
);

router.put('/:id',
  authorizeRoles('admin'),
  validateMongoId('id'),
  handleValidationErrors,
  foodController.updateExcessFood
);

router.delete('/:id',
  authorizeRoles('admin'),
  validateMongoId('id'),
  handleValidationErrors,
  foodController.deleteExcessFood
);

router.get('/stats/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  foodController.getFoodStats
);

// Claim routes (for students, staff, and NGOs)
router.post('/:id/claim',
  foodClaimLimiter,
  validateMongoId('id'),
  handleValidationErrors,
  foodController.claimFood
);

router.get('/claims/my', foodController.getMyClaims);
router.get('/claims/:id',
  validateMongoId('id'),
  handleValidationErrors,
  foodController.getClaimById
);

router.put('/claims/:id/pickup',
  validateMongoId('id'),
  handleValidationErrors,
  foodController.markClaimAsPickedUp
);

router.post('/claims/:id/feedback',
  validateMongoId('id'),
  handleValidationErrors,
  foodController.addClaimFeedback
);

// Admin claim management
router.get('/claims/all',
  authorizeRoles('admin'),
  foodController.getAllClaims
);

router.get('/claims/type/:claimType',
  authorizeRoles('admin'),
  foodController.getClaimsByType
);

module.exports = router;
