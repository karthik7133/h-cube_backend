const { ExcessFood, FoodClaim, User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');
const { uploadImage, deleteImage } = require('../config/cloudinary');

// Add excess food (Admin only)
const addExcessFood = async (req, res) => {
  try {
    const { mealType, quantity, unit, description, expiryHours, pickupInstructions } = req.body;
    const hostelId = req.user.hostelId._id;
    const createdBy = req.user._id;

    // Parse quantity from string format (e.g., "10 kg rice" -> 10, "kg")
    let parsedQuantity = quantity;
    let parsedUnit = unit || 'servings';
    
    if (typeof quantity === 'string') {
      const match = quantity.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)/);
      if (match) {
        parsedQuantity = parseFloat(match[1]);
        parsedUnit = match[2] || unit || 'servings';
      }
    }

    // Calculate expiry time
    const expiryTime = new Date(Date.now() + (expiryHours || 4) * 60 * 60 * 1000);

    const excessFood = new ExcessFood({
      hostelId,
      mealType,
      quantity: parsedQuantity,
      unit: parsedUnit,
      description,
      expiryTime,
      pickupInstructions,
      createdBy,
    });

    // Handle image uploads
    if (req.files && req.files.length > 0) {
      const uploadPromises = req.files.map(async (file) => {
        const result = await uploadImage(file.buffer, 'excess-food');
        return {
          url: result.url,
          publicId: result.publicId,
        };
      });

      excessFood.images = await Promise.all(uploadPromises);
    }

    await excessFood.save();

    await excessFood.populate([
      { path: 'hostelId', select: 'name location' },
      { path: 'createdBy', select: 'name' }
    ]);

    logger.info(`Excess food added: ${excessFood._id} by ${req.user.email}`);

    ApiResponse.success(res, { excessFood }, 'Excess food added successfully', 201);

  } catch (error) {
    logger.error('Add excess food error:', error);
    ApiResponse.error(res, 'Failed to add excess food');
  }
};

// Get available food
const getAvailableFood = async (req, res) => {
  try {
    const { hostelId } = req.query;
    const availableFood = await ExcessFood.getAvailable(hostelId);

    ApiResponse.success(res, { availableFood });

  } catch (error) {
    logger.error('Get available food error:', error);
    ApiResponse.error(res, 'Failed to get available food');
  }
};

// Get expiring soon food
const getExpiringSoon = async (req, res) => {
  try {
    const { hostelId } = req.query;
    const expiringSoon = await ExcessFood.getExpiringSoon(hostelId);

    ApiResponse.success(res, { expiringSoon });

  } catch (error) {
    logger.error('Get expiring soon food error:', error);
    ApiResponse.error(res, 'Failed to get expiring soon food');
  }
};

// Get food by ID
const getFoodById = async (req, res) => {
  try {
    const { id } = req.params;

    const food = await ExcessFood.findById(id)
      .populate('hostelId', 'name location')
      .populate('createdBy', 'name')
      .populate('claimedBy', 'name email');

    if (!food) {
      return ApiResponse.notFound(res, 'Food not found');
    }

    ApiResponse.success(res, { food });

  } catch (error) {
    logger.error('Get food by ID error:', error);
    ApiResponse.error(res, 'Failed to get food');
  }
};

// Get hostel food (Admin only)
const getHostelFood = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { page = 1, limit = 10, status, mealType } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { hostelId };
    if (status) query.status = status;
    if (mealType) query.mealType = mealType;

    const food = await ExcessFood.find(query)
      .populate('createdBy', 'name')
      .populate('claimedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await ExcessFood.countDocuments(query);

    ApiResponse.success(res, {
      food,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get hostel food error:', error);
    ApiResponse.error(res, 'Failed to get hostel food');
  }
};

// Update excess food (Admin only)
const updateExcessFood = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const food = await ExcessFood.findById(id);
    if (!food) {
      return ApiResponse.notFound(res, 'Food not found');
    }

    // Update allowed fields
    const allowedUpdates = ['quantity', 'description', 'pickupInstructions', 'status'];
    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        food[field] = updates[field];
      }
    });

    await food.save();

    ApiResponse.success(res, { food }, 'Food updated successfully');

  } catch (error) {
    logger.error('Update excess food error:', error);
    ApiResponse.error(res, 'Failed to update food');
  }
};

// Delete excess food (Admin only)
const deleteExcessFood = async (req, res) => {
  try {
    const { id } = req.params;

    const food = await ExcessFood.findById(id);
    if (!food) {
      return ApiResponse.notFound(res, 'Food not found');
    }

    // Delete images if exist
    if (food.images && food.images.length > 0) {
      const deletePromises = food.images.map(async (image) => {
        try {
          await deleteImage(image.publicId);
        } catch (error) {
          logger.warn('Failed to delete food image:', error);
        }
      });
      await Promise.all(deletePromises);
    }

    await ExcessFood.findByIdAndDelete(id);

    logger.info(`Excess food deleted: ${food._id}`);

    ApiResponse.success(res, null, 'Food deleted successfully');

  } catch (error) {
    logger.error('Delete excess food error:', error);
    ApiResponse.error(res, 'Failed to delete food');
  }
};

// Claim food
const claimFood = async (req, res) => {
  try {
    const { id } = req.params;
    const { claimedQuantity } = req.body;

    const food = await ExcessFood.findById(id);
    if (!food) {
      return ApiResponse.notFound(res, 'Food not found');
    }

    // Check if food is available
    if (food.status !== 'available') {
      return ApiResponse.error(res, 'Food is no longer available', 400);
    }

    // Check if food has expired
    if (new Date() > food.expiryTime) {
      food.status = 'expired';
      await food.save();
      return ApiResponse.error(res, 'Food has expired', 400);
    }

    // Check if user has already claimed this food
    const existingClaim = await FoodClaim.findOne({
      foodId: id,
      claimedBy: req.user._id,
    });

    if (existingClaim) {
      return ApiResponse.error(res, 'You have already claimed this food', 400);
    }

    // Determine claim type based on user role
    let claimType = 'student';
    if (req.user.role === 'ngo') claimType = 'ngo';
    else if (req.user.role === 'staff') claimType = 'staff';

    // Create food claim
    const foodClaim = new FoodClaim({
      foodId: id,
      claimedBy: req.user._id,
      claimType,
      claimedQuantity: claimedQuantity || food.quantity,
    });

    await foodClaim.save();

    // Update food status
    await food.claim(req.user._id, claimType, claimedQuantity);

    await foodClaim.populate([
      { path: 'foodId', select: 'mealType quantity expiryTime' }
    ]);

    logger.info(`Food claimed: ${id} by ${req.user.email}`);

    ApiResponse.success(res, { foodClaim }, 'Food claimed successfully', 201);

  } catch (error) {
    logger.error('Claim food error:', error);
    ApiResponse.error(res, 'Failed to claim food');
  }
};

// Get my claims
const getMyClaims = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const skip = (page - 1) * limit;

    const claims = await FoodClaim.getByUser(req.user._id, status)
      .skip(skip)
      .limit(parseInt(limit));

    const total = await FoodClaim.countDocuments({ 
      claimedBy: req.user._id,
      ...(status && { status })
    });

    ApiResponse.success(res, {
      claims,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get my claims error:', error);
    ApiResponse.error(res, 'Failed to get claims');
  }
};

// Get claim by ID
const getClaimById = async (req, res) => {
  try {
    const { id } = req.params;

    const claim = await FoodClaim.findById(id)
      .populate('foodId', 'mealType quantity expiryTime pickupInstructions')
      .populate('claimedBy', 'name email phone');

    if (!claim) {
      return ApiResponse.notFound(res, 'Claim not found');
    }

    // Check if user owns the claim or is admin
    if (req.user.role !== 'admin' && claim.claimedBy._id.toString() !== req.user._id.toString()) {
      return ApiResponse.forbidden(res, 'Access denied');
    }

    ApiResponse.success(res, { claim });

  } catch (error) {
    logger.error('Get claim by ID error:', error);
    ApiResponse.error(res, 'Failed to get claim');
  }
};

// Mark claim as picked up
const markClaimAsPickedUp = async (req, res) => {
  try {
    const { id } = req.params;

    const claim = await FoodClaim.findById(id);
    if (!claim) {
      return ApiResponse.notFound(res, 'Claim not found');
    }

    // Check if user owns the claim
    if (claim.claimedBy.toString() !== req.user._id.toString()) {
      return ApiResponse.forbidden(res, 'Access denied');
    }

    if (claim.status !== 'claimed') {
      return ApiResponse.error(res, 'Claim cannot be marked as picked up', 400);
    }

    await claim.markAsPickedUp();

    ApiResponse.success(res, { claim }, 'Claim marked as picked up successfully');

  } catch (error) {
    logger.error('Mark claim as picked up error:', error);
    ApiResponse.error(res, 'Failed to mark claim as picked up');
  }
};

// Add claim feedback
const addClaimFeedback = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;

    const claim = await FoodClaim.findById(id);
    if (!claim) {
      return ApiResponse.notFound(res, 'Claim not found');
    }

    // Check if user owns the claim
    if (claim.claimedBy.toString() !== req.user._id.toString()) {
      return ApiResponse.forbidden(res, 'Access denied');
    }

    if (claim.status !== 'picked-up') {
      return ApiResponse.error(res, 'Feedback can only be added for picked up claims', 400);
    }

    await claim.addFeedback(rating, comment);

    ApiResponse.success(res, { claim }, 'Feedback added successfully');

  } catch (error) {
    logger.error('Add claim feedback error:', error);
    ApiResponse.error(res, 'Failed to add feedback');
  }
};

// Get all claims (Admin only)
const getAllClaims = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, claimType } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = {};
    if (status) query.status = status;
    if (claimType) query.claimType = claimType;

    const claims = await FoodClaim.find(query)
      .populate('claimedBy', 'name email role')
      .populate('foodId', 'mealType quantity')
      .sort({ claimTime: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await FoodClaim.countDocuments(query);

    ApiResponse.success(res, {
      claims,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get all claims error:', error);
    ApiResponse.error(res, 'Failed to get claims');
  }
};

// Get claims by type (Admin only)
const getClaimsByType = async (req, res) => {
  try {
    const { claimType } = req.params;
    const { startDate, endDate } = req.query;

    let start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    let end = endDate ? new Date(endDate) : new Date();

    const claims = await FoodClaim.getByType(claimType, start, end);

    ApiResponse.success(res, { claims });

  } catch (error) {
    logger.error('Get claims by type error:', error);
    ApiResponse.error(res, 'Failed to get claims by type');
  }
};

// Get food statistics (Admin only)
const getFoodStats = async (req, res) => {
  try {
    const { hostelId } = req.params;

    const stats = await ExcessFood.aggregate([
      { $match: { hostelId: mongoose.Types.ObjectId(hostelId) } },
      {
        $group: {
          _id: {
            status: '$status',
            mealType: '$mealType',
          },
          count: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' }
        }
      },
      {
        $group: {
          _id: '$_id.status',
          mealTypes: {
            $push: {
              mealType: '$_id.mealType',
              count: '$count',
              totalQuantity: '$totalQuantity'
            }
          },
          total: { $sum: '$count' },
          totalQuantity: { $sum: '$totalQuantity' }
        }
      }
    ]);

    ApiResponse.success(res, { stats });

  } catch (error) {
    logger.error('Get food stats error:', error);
    ApiResponse.error(res, 'Failed to get food statistics');
  }
};

module.exports = {
  addExcessFood,
  getAvailableFood,
  getExpiringSoon,
  getFoodById,
  getHostelFood,
  updateExcessFood,
  deleteExcessFood,
  claimFood,
  getMyClaims,
  getClaimById,
  markClaimAsPickedUp,
  addClaimFeedback,
  getAllClaims,
  getClaimsByType,
  getFoodStats,
};
