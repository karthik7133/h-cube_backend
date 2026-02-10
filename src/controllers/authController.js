const { User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');
const { uploadImage } = require('../config/cloudinary');

// Register new user (after Firebase authentication)
const register = async (req, res) => {
  console.log('\n🟢 ========== REGISTER CONTROLLER HIT ==========');
  console.log('🟢 Request Body:', JSON.stringify(req.body, null, 2));

  try {
    const { firebaseUid, name, email, role, hostelId, roomNumber, phone } = req.body;

    console.log('🟢 Extracted data:', { firebaseUid, name, email, role, phone });

    // Check if user already exists
    console.log('🟢 Checking if user already exists...');
    const existingUser = await User.findOne({
      $or: [{ firebaseUid }, { email }]
    });

    if (existingUser) {
      console.log('⚠️  User already exists:', existingUser.email);
      return ApiResponse.conflict(res, 'User already exists');
    }

    console.log('🟢 User does not exist, creating new user...');

    // Create new user
    const user = new User({
      firebaseUid,
      name,
      email,
      role: role || 'student',
      hostelId,
      roomNumber,
      phone,
    });

    await user.save();
    console.log('✅ User saved to MongoDB:', { id: user._id, email: user.email });

    logger.info(`New user registered: ${email}`);

    ApiResponse.success(res, {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        hostelId: user.hostelId,
        roomNumber: user.roomNumber,
      }
    }, 'User registered successfully', 201);

  } catch (error) {
    console.log('❌ REGISTER ERROR:', error);
    logger.error('Registration error:', error);
    ApiResponse.error(res, 'Registration failed');
  }
  console.log('🟢 ========== END REGISTER CONTROLLER ==========\n');
};

// Login user (verify Firebase token and return user data)
const login = async (req, res) => {
  console.log('\n🔵 ========== LOGIN CONTROLLER HIT ==========');
  console.log('🔵 Request Body:', JSON.stringify(req.body, null, 2));
  console.log('🔵 Request Headers:', JSON.stringify(req.headers, null, 2));

  try {
    const { firebaseUid, email } = req.body;

    console.log('🔵 Extracted firebaseUid:', firebaseUid);
    console.log('🔵 Extracted email:', email);

    // Find user by Firebase UID or email
    console.log('🔵 Searching for user in MongoDB...');
    const user = await User.findOne({
      $or: [{ firebaseUid }, { email }],
      isActive: true
    }).populate('hostelId', 'name location');

    console.log('🔵 User found:', user ? 'YES' : 'NO');
    if (user) {
      console.log('🔵 User details:', { id: user._id, email: user.email, firebaseUid: user.firebaseUid });
    }

    if (!user) {
      console.log('❌ User not found in database');
      return ApiResponse.notFound(res, 'User not found');
    }

    // Update last login
    console.log('🔵 Updating last login...');
    await user.updateLastLogin();

    logger.info(`User logged in: ${user.email}`);
    console.log('✅ Login successful, sending response');

    ApiResponse.success(res, {
      user: user.profile,
      lastLogin: user.lastLogin,
    }, 'Login successful');

  } catch (error) {
    console.log('❌ LOGIN ERROR:', error);
    logger.error('Login error:', error);
    ApiResponse.error(res, 'Login failed');
  }
  console.log('🔵 ========== END LOGIN CONTROLLER ==========\n');
};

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
  try {
    if (!req.file) {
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

// Logout user
const logout = async (req, res) => {
  try {
    // In a real app, you might want to invalidate the token
    // For Firebase, tokens are automatically invalidated when revoked
    logger.info(`User logged out: ${req.user.email}`);

    ApiResponse.success(res, null, 'Logout successful');

  } catch (error) {
    logger.error('Logout error:', error);
    ApiResponse.error(res, 'Failed to logout');
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  uploadProfilePhoto,
  logout,
};
