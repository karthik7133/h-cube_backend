const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles, authorizeHostelAccess } = require('../middlewares/auth');
const hostelController = require('../controllers/hostelController');

// All routes require authentication
router.use(authenticateToken);

// Public routes (for authenticated users)
router.get('/', hostelController.getAllHostels);
router.get('/:id', hostelController.getHostelById);
router.get('/:id/occupancy', hostelController.getHostelOccupancy);

// Admin only routes
router.post('/', authorizeRoles('admin'), hostelController.createHostel);
router.put('/:id', authorizeRoles('admin'), hostelController.updateHostel);
router.delete('/:id', authorizeRoles('admin'), hostelController.deleteHostel);
router.put('/:id/warden', authorizeRoles('admin'), hostelController.updateWarden);

// Warden specific routes
router.get('/:id/residents', authorizeRoles('admin', 'staff'), hostelController.getHostelResidents);
router.get('/:id/statistics', authorizeRoles('admin', 'staff'), hostelController.getHostelStatistics);

module.exports = router;
