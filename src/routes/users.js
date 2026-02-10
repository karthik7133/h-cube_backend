const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const userController = require('../controllers/userController');
const upload = require('../middlewares/upload');

// All routes require authentication
router.use(authenticateToken);

// User profile routes
router.get('/profile', userController.getProfile);
router.put('/profile', userController.updateProfile);
router.post('/profile-photo', upload.uploadProfilePhoto, userController.uploadProfilePhoto);

// Admin only routes
router.get('/all', authorizeRoles('admin'), userController.getAllUsers);
router.get('/:id', authorizeRoles('admin'), userController.getUserById);
router.put('/:id/status', authorizeRoles('admin'), userController.updateUserStatus);
router.delete('/:id', authorizeRoles('admin'), userController.deleteUser);

// Staff routes (for maintenance staff to see assigned tasks)
router.get('/staff/assigned', authorizeRoles('staff'), userController.getStaffProfile);

module.exports = router;
