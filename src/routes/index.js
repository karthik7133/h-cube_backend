const express = require('express');
const router = express.Router();

// Import route modules
const authRoutes = require('./auth');
const userRoutes = require('./users');
const hostelRoutes = require('./hostels');
const complaintRoutes = require('./complaints');
const maintenanceRoutes = require('./maintenance');
const leaveRoutes = require('./leave');
const feedbackRoutes = require('./feedback');
const foodRoutes = require('./food');
const visitorRoutes = require('./visitors');

// API routes
console.log('🟢 [ROUTES/INDEX] Mounting auth routes at /auth...');
router.use('/auth', authRoutes);
console.log('🟢 [ROUTES/INDEX] Auth routes mounted successfully');
router.use('/users', userRoutes);
router.use('/hostels', hostelRoutes);
router.use('/complaints', complaintRoutes);
router.use('/maintenance', maintenanceRoutes);
router.use('/leave', leaveRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/food', foodRoutes);
router.use('/visitors', visitorRoutes);
router.use('/notifications', require('./notifications'));
router.use('/dashboard', require('./dashboard'));

// Health check route
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// API documentation route
router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Hostel Management System API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      hostels: '/api/hostels',
      complaints: '/api/complaints',
      maintenance: '/api/maintenance',
      leave: '/api/leave',
      feedback: '/api/feedback',
      food: '/api/food',
      visitors: '/api/visitors',
    },
    documentation: '/api/docs',
  });
});

module.exports = router;
