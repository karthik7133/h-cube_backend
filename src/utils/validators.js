const { body, param, query, validationResult } = require('express-validator');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array(), 'Validation failed');
  }
  next();
};

// User validation rules
const validateUserRegistration = [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('role').isIn(['student', 'admin', 'staff', 'ngo']).withMessage('Invalid role'),
  body('hostelId').isMongoId().withMessage('Valid hostel ID required'),
  body('roomNumber').optional().isAlphanumeric().withMessage('Room number must be alphanumeric'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required'),
];

// Complaint validation rules
const validateComplaint = [
  body('category').isIn(['electricity', 'water', 'cleaning', 'furniture', 'other']).withMessage('Invalid category'),
  body('description').trim().isLength({ min: 10, max: 500 }).withMessage('Description must be 10-500 characters'),
  body('roomNumber').isAlphanumeric().withMessage('Room number must be alphanumeric'),
];

// Leave request validation rules
const validateLeaveRequest = [
  body('fromDate').isISO8601().withMessage('Valid from date required'),
  body('toDate').isISO8601().withMessage('Valid to date required'),
  body('reason').trim().isLength({ min: 5, max: 200 }).withMessage('Reason must be 5-200 characters'),
  body().custom((value, { req }) => {
    if (new Date(req.body.fromDate) >= new Date(req.body.toDate)) {
      throw new Error('To date must be after from date');
    }
    return true;
  }),
];

// Mess feedback validation rules
const validateMessFeedback = [
  body('foodQuality').isInt({ min: 1, max: 5 }).withMessage('Food quality must be 1-5'),
  body('cleanliness').isInt({ min: 1, max: 5 }).withMessage('Cleanliness must be 1-5'),
  body('taste').isInt({ min: 1, max: 5 }).withMessage('Taste must be 1-5'),
  body('comment').optional().trim().isLength({ max: 300 }).withMessage('Comment must be max 300 characters'),
];

// Excess food validation rules
const validateExcessFood = [
  body('mealType').isIn(['breakfast', 'lunch', 'dinner']).withMessage('Invalid meal type'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('expiryHours').isInt({ min: 1, max: 24 }).withMessage('Expiry hours must be 1-24'),
];

// MongoDB ID validation
const validateMongoId = (paramName = 'id') => [
  param(paramName).isMongoId().withMessage(`Valid ${paramName} required`),
];

module.exports = {
  handleValidationErrors,
  validateUserRegistration,
  validateComplaint,
  validateLeaveRequest,
  validateMessFeedback,
  validateExcessFood,
  validateMongoId,
};
