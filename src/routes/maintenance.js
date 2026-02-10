const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { validateMongoId, handleValidationErrors } = require('../utils/validators');
const maintenanceController = require('../controllers/maintenanceController');

// All routes require authentication
router.use(authenticateToken);

// Admin routes
router.post('/', 
  authorizeRoles('admin'),
  maintenanceController.createMaintenanceTask
);

router.get('/', 
  authorizeRoles('admin', 'staff'),
  maintenanceController.getMaintenanceTasks
);

router.get('/hostel/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  maintenanceController.getHostelMaintenanceTasks
);

router.put('/:id',
  authorizeRoles('admin'),
  validateMongoId('id'),
  handleValidationErrors,
  maintenanceController.updateMaintenanceTask
);

router.delete('/:id',
  authorizeRoles('admin'),
  validateMongoId('id'),
  handleValidationErrors,
  maintenanceController.deleteMaintenanceTask
);

// Staff routes
router.get('/assigned',
  authorizeRoles('staff'),
  maintenanceController.getAssignedTasks
);

router.put('/:id/complete',
  authorizeRoles('staff'),
  validateMongoId('id'),
  handleValidationErrors,
  maintenanceController.completeTask
);

router.put('/:id/progress',
  authorizeRoles('staff'),
  validateMongoId('id'),
  handleValidationErrors,
  maintenanceController.updateTaskProgress
);

// Common routes
router.get('/:id',
  validateMongoId('id'),
  handleValidationErrors,
  maintenanceController.getTaskById
);

router.get('/stats/:hostelId',
  authorizeRoles('admin'),
  validateMongoId('hostelId'),
  handleValidationErrors,
  maintenanceController.getMaintenanceStats
);

module.exports = router;
