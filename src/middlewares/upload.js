const multer = require('multer');
const path = require('path');
const ApiResponse = require('../utils/responseHelper');

// Configure multer for file uploads
const storage = multer.memoryStorage();

// File filter for images only
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'), false);
  }
};

// Configure upload middleware
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 5, // Maximum 5 files at once
  },
});

// Single file upload middleware
const uploadSingle = (fieldName) => {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return ApiResponse.error(res, 'File size too large. Maximum 5MB allowed.', 400);
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return ApiResponse.error(res, 'Unexpected file field.', 400);
        }
        return ApiResponse.error(res, 'File upload error.', 400);
      } else if (err) {
        return ApiResponse.error(res, err.message, 400);
      }
      next();
    });
  };
};

// Multiple files upload middleware
const uploadMultiple = (fieldName, maxCount = 5) => {
  return (req, res, next) => {
    upload.array(fieldName, maxCount)(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return ApiResponse.error(res, 'File size too large. Maximum 5MB allowed.', 400);
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
          return ApiResponse.error(res, `Too many files. Maximum ${maxCount} files allowed.`, 400);
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return ApiResponse.error(res, 'Unexpected file field.', 400);
        }
        return ApiResponse.error(res, 'File upload error.', 400);
      } else if (err) {
        return ApiResponse.error(res, err.message, 400);
      }
      next();
    });
  };
};

// Profile photo upload middleware
const uploadProfilePhoto = uploadSingle('profilePhoto');

// Complaint images upload middleware
const uploadComplaintImages = uploadMultiple('images', 3);

// Food images upload middleware
const uploadFoodImages = uploadMultiple('images', 3);

// Document upload middleware (for leave requests, etc.)
const uploadDocuments = uploadMultiple('documents', 2);

module.exports = {
  uploadSingle,
  uploadMultiple,
  uploadProfilePhoto,
  uploadComplaintImages,
  uploadFoodImages,
  uploadDocuments,
};
