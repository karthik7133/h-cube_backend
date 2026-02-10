const { User, Hostel } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');
const { uploadImage, deleteImage } = require('../config/cloudinary');

// Get user profile
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('hostelId', 'name location contactInfo')
      .select('-firebaseUid');

    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    ApiResponse.success(res, { user: user.profile });

  } catch (error) {
    logger.error('Get profile error:', error);
    ApiResponse.error(res, 'Failed to get profile');
  }
};

// Update user profile
const updateProfile = async (req, res) => {
  try {
    const { name, phone, roomNumber } = req.body;
    const userId = req.user._id;

    const user = await User.findById(userId);
    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    // Update allowed fields
    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (roomNumber && user.role === 'student') user.roomNumber = roomNumber;

    await user.save();

    logger.info(`Profile updated: ${user.email}`);

    ApiResponse.success(res, { user: user.profile }, 'Profile updated successfully');

  } catch (error) {
    logger.error('Update profile error:', error);
    ApiResponse.error(res, 'Failed to update profile');
  }
};

// Upload profile photo
const uploadProfilePhoto = async (req, res) => {
  console.log('🔵 [PROFILE] Upload Photo Hit');
  console.log('🔵 File present:', !!req.file);
  console.log('🔵 User:', req.user._id);

  try {
    if (!req.file) {
      console.log('❌ [PROFILE] No file in request');
      return ApiResponse.error(res, 'No file uploaded', 400);
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    // Delete old profile photo if exists
    if (user.profilePhoto?.publicId) {
      try {
        await deleteImage(user.profilePhoto.publicId);
      } catch (error) {
        logger.warn('Failed to delete old profile photo:', error);
      }
    }

    // Upload new photo
    const uploadResult = await uploadImage(req.file.buffer, 'profile-photos');

    user.profilePhoto = {
      url: uploadResult.url,
      publicId: uploadResult.publicId,
    };

    await user.save();

    logger.info(`Profile photo uploaded: ${user.email}`);

    ApiResponse.success(res, {
      profilePhoto: user.profilePhoto
    }, 'Profile photo uploaded successfully');

  } catch (error) {
    logger.error('Upload profile photo error:', error);
    ApiResponse.error(res, 'Failed to upload profile photo');
  }
};

// Get all users (Admin only)
const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, role, hostelId, search } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = {};
    if (role) query.role = role;
    if (hostelId) query.hostelId = hostelId;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { roomNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query)
      .populate('hostelId', 'name')
      .select('-firebaseUid')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    ApiResponse.success(res, {
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get all users error:', error);
    ApiResponse.error(res, 'Failed to get users');
  }
};

// Get user by ID (Admin only)
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id)
      .populate('hostelId', 'name location contactInfo')
      .select('-firebaseUid');

    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    ApiResponse.success(res, { user });

  } catch (error) {
    logger.error('Get user by ID error:', error);
    ApiResponse.error(res, 'Failed to get user');
  }
};

// Update user status (Admin only)
const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    user.isActive = isActive;
    await user.save();

    logger.info(`User status updated: ${user.email} -> ${isActive}`);

    ApiResponse.success(res, { user: user.profile }, 'User status updated successfully');

  } catch (error) {
    logger.error('Update user status error:', error);
    ApiResponse.error(res, 'Failed to update user status');
  }
};

// Delete user (Admin only)
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    // Delete profile photo if exists
    if (user.profilePhoto?.publicId) {
      try {
        await deleteImage(user.profilePhoto.publicId);
      } catch (error) {
        logger.warn('Failed to delete profile photo:', error);
      }
    }

    await User.findByIdAndDelete(id);

    logger.info(`User deleted: ${user.email}`);

    ApiResponse.success(res, null, 'User deleted successfully');

  } catch (error) {
    logger.error('Delete user error:', error);
    ApiResponse.error(res, 'Failed to delete user');
  }
};

// Get staff profile (Staff only)
const getStaffProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('hostelId', 'name location')
      .select('-firebaseUid');

    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    // Get staff-specific data
    const { MaintenanceTask } = require('../models');
    const assignedTasks = await MaintenanceTask.find({
      staffId: user._id,
      status: { $in: ['pending', 'in-progress'] }
    }).populate('hostelId', 'name');

    ApiResponse.success(res, {
      user: user.profile,
      assignedTasks,
    });

  } catch (error) {
    logger.error('Get staff profile error:', error);
    ApiResponse.error(res, 'Failed to get staff profile');
  }
};

module.exports = {
  getProfile,
  updateProfile,
  uploadProfilePhoto,
  getAllUsers,
  getUserById,
  updateUserStatus,
  deleteUser,
  getStaffProfile,
};
