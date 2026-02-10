const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

// All routes are protected and require admin/staff role
router.use(authenticateToken);
router.use(authorizeRoles('admin', 'staff'));

router.get('/stats', dashboardController.getStats);

module.exports = router;
