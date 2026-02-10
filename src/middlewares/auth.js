const { auth } = require('../config/firebase');
const { User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');

/**
 * Firebase Authentication Middleware
 * Verifies Firebase ID token and attaches user to request object
 */
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return ApiResponse.unauthorized(res, 'Access token required');
    }

    const token = authHeader.split(' ')[1];

    // Verify Firebase ID token
    const decodedToken = await auth.verifyIdToken(token);
    
    // Find user in database
    const user = await User.findOne({ 
      firebaseUid: decodedToken.uid,
      isActive: true 
    }).populate('hostelId', 'name location');

    if (!user) {
      return ApiResponse.unauthorized(res, 'User not found or inactive');
    }

    // Update last login
    await user.updateLastLogin();

    // Attach user to request object
    req.user = user;
    req.firebaseUser = decodedToken;

    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    
    if (error.code === 'auth/id-token-expired') {
      return ApiResponse.unauthorized(res, 'Token expired');
    } else if (error.code === 'auth/id-token-revoked') {
      return ApiResponse.unauthorized(res, 'Token revoked');
    } else if (error.code === 'auth/invalid-id-token') {
      return ApiResponse.unauthorized(res, 'Invalid token');
    }
    
    return ApiResponse.unauthorized(res, 'Authentication failed');
  }
};

/**
 * Role-based access control middleware
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Authentication required');
    }

    if (!allowedRoles.includes(req.user.role)) {
      return ApiResponse.forbidden(res, 'Insufficient permissions');
    }

    next();
  };
};

/**
 * Check if user belongs to specific hostel (for hostel-specific operations)
 */
const authorizeHostelAccess = (req, res, next) => {
  if (!req.user) {
    return ApiResponse.unauthorized(res, 'Authentication required');
  }

  // Admin can access all hostels
  if (req.user.role === 'admin') {
    return next();
  }

  // Check if user belongs to the requested hostel
  const requestedHostelId = req.params.hostelId || req.body.hostelId;
  
  if (requestedHostelId && req.user.hostelId._id.toString() !== requestedHostelId) {
    return ApiResponse.forbidden(res, 'Access denied to this hostel');
  }

  next();
};

/**
 * Check if user can access specific resource (owner or admin)
 */
const authorizeResourceAccess = (resourceField = 'studentId') => {
  return (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Authentication required');
    }

    // Admin can access all resources
    if (req.user.role === 'admin') {
      return next();
    }

    // For staff, check if they are assigned to the resource
    if (req.user.role === 'staff' && resourceField === 'assignedStaffId') {
      return next();
    }

    // Check if user owns the resource
    const resourceId = req.params.id || req.body[resourceField];
    if (req.user._id.toString() === resourceId) {
      return next();
    }

    return ApiResponse.forbidden(res, 'Access denied to this resource');
  };
};

/**
 * Optional authentication - doesn't fail if no token provided
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    const decodedToken = await auth.verifyIdToken(token);
    
    const user = await User.findOne({ 
      firebaseUid: decodedToken.uid,
      isActive: true 
    }).populate('hostelId', 'name location');

    if (user) {
      req.user = user;
      req.firebaseUser = decodedToken;
    }

    next();
  } catch (error) {
    // Don't fail the request, just continue without user
    logger.warn('Optional authentication failed:', error.message);
    next();
  }
};

module.exports = {
  authenticateToken,
  authorizeRoles,
  authorizeHostelAccess,
  authorizeResourceAccess,
  optionalAuth,
};
