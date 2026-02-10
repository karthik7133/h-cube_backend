const express = require('express');
const router = express.Router();
const { authLimiter } = require('../middlewares/rateLimiter');
const { authenticateToken } = require('../middlewares/auth');
const authController = require('../controllers/authController');

// Public routes
router.post('/register', authLimiter, authController.register);
console.log('🟢 [AUTH ROUTES] Defining /login route...');
router.post('/login', authController.login); // TEMPORARILY REMOVED RATE LIMITER FOR TESTING
console.log('🟢 [AUTH ROUTES] /login route defined successfully');

// Protected routes
router.get('/me', authenticateToken, authController.getProfile);
router.put('/profile', authenticateToken, authController.updateProfile);
router.post('/logout', authenticateToken, authController.logout);

module.exports = router;
