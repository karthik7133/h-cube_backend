const { Hostel, User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');

// Get all hostels
const getAllHostels = async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } }
      ];
    }

    const hostels = await Hostel.find(query)
      .populate('wardenId', 'name email phone')
      .sort({ name: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Hostel.countDocuments(query);

    ApiResponse.success(res, {
      hostels,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get all hostels error:', error);
    ApiResponse.error(res, 'Failed to get hostels');
  }
};

// Get hostel by ID
const getHostelById = async (req, res) => {
  try {
    const { id } = req.params;

    const hostel = await Hostel.findById(id)
      .populate('wardenId', 'name email phone');

    if (!hostel) {
      return ApiResponse.notFound(res, 'Hostel not found');
    }

    ApiResponse.success(res, { hostel });

  } catch (error) {
    logger.error('Get hostel by ID error:', error);
    ApiResponse.error(res, 'Failed to get hostel');
  }
};

// Create new hostel (Admin only)
const createHostel = async (req, res) => {
  try {
    const {
      name,
      location,
      totalRooms,
      wardenId,
      capacity,
      facilities,
      rules,
      contactInfo
    } = req.body;

    // Check if warden exists and is admin
    const warden = await User.findById(wardenId);
    if (!warden || warden.role !== 'admin') {
      return ApiResponse.error(res, 'Invalid warden assigned', 400);
    }

    const hostel = new Hostel({
      name,
      location,
      totalRooms,
      wardenId,
      capacity,
      facilities,
      rules,
      contactInfo,
    });

    await hostel.save();

    // Update warden's hostel if not already set
    if (!warden.hostelId) {
      warden.hostelId = hostel._id;
      await warden.save();
    }

    logger.info(`New hostel created: ${hostel.name}`);

    ApiResponse.success(res, { hostel }, 'Hostel created successfully', 201);

  } catch (error) {
    logger.error('Create hostel error:', error);
    ApiResponse.error(res, 'Failed to create hostel');
  }
};

// Update hostel (Admin only)
const updateHostel = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const hostel = await Hostel.findById(id);
    if (!hostel) {
      return ApiResponse.notFound(res, 'Hostel not found');
    }

    // Update allowed fields
    const allowedUpdates = [
      'name', 'location', 'totalRooms', 'capacity', 
      'facilities', 'rules', 'contactInfo', 'isActive'
    ];

    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        hostel[field] = updates[field];
      }
    });

    await hostel.save();

    logger.info(`Hostel updated: ${hostel.name}`);

    ApiResponse.success(res, { hostel }, 'Hostel updated successfully');

  } catch (error) {
    logger.error('Update hostel error:', error);
    ApiResponse.error(res, 'Failed to update hostel');
  }
};

// Delete hostel (Admin only)
const deleteHostel = async (req, res) => {
  try {
    const { id } = req.params;

    const hostel = await Hostel.findById(id);
    if (!hostel) {
      return ApiResponse.notFound(res, 'Hostel not found');
    }

    // Check if there are residents
    const residentCount = await User.countDocuments({ 
      hostelId: id, 
      isActive: true 
    });

    if (residentCount > 0) {
      return ApiResponse.error(res, 'Cannot delete hostel with active residents', 400);
    }

    await Hostel.findByIdAndDelete(id);

    logger.info(`Hostel deleted: ${hostel.name}`);

    ApiResponse.success(res, null, 'Hostel deleted successfully');

  } catch (error) {
    logger.error('Delete hostel error:', error);
    ApiResponse.error(res, 'Failed to delete hostel');
  }
};

// Update hostel warden (Admin only)
const updateWarden = async (req, res) => {
  try {
    const { id } = req.params;
    const { wardenId } = req.body;

    const hostel = await Hostel.findById(id);
    if (!hostel) {
      return ApiResponse.notFound(res, 'Hostel not found');
    }

    // Check if new warden exists and is admin
    const newWarden = await User.findById(wardenId);
    if (!newWarden || newWarden.role !== 'admin') {
      return ApiResponse.error(res, 'Invalid warden assigned', 400);
    }

    // Update old warden
    if (hostel.wardenId) {
      await User.findByIdAndUpdate(hostel.wardenId, { hostelId: null });
    }

    // Update new warden
    hostel.wardenId = wardenId;
    newWarden.hostelId = hostel._id;

    await hostel.save();
    await newWarden.save();

    logger.info(`Hostel warden updated: ${hostel.name} -> ${newWarden.name}`);

    ApiResponse.success(res, { hostel }, 'Warden updated successfully');

  } catch (error) {
    logger.error('Update warden error:', error);
    ApiResponse.error(res, 'Failed to update warden');
  }
};

// Get hostel occupancy
const getHostelOccupancy = async (req, res) => {
  try {
    const { id } = req.params;

    const hostel = await Hostel.findById(id);
    if (!hostel) {
      return ApiResponse.notFound(res, 'Hostel not found');
    }

    const occupancy = {
      totalRooms: hostel.totalRooms,
      currentOccupancy: hostel.currentOccupancy,
      availableRooms: hostel.availableRooms,
      occupancyPercentage: hostel.occupancyPercentage,
    };

    ApiResponse.success(res, { occupancy });

  } catch (error) {
    logger.error('Get hostel occupancy error:', error);
    ApiResponse.error(res, 'Failed to get occupancy');
  }
};

// Get hostel residents (Admin/Staff only)
const getHostelResidents = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10, role, search } = req.query;
    const skip = (page - 1) * limit;

    // Verify hostel exists
    const hostel = await Hostel.findById(id);
    if (!hostel) {
      return ApiResponse.notFound(res, 'Hostel not found');
    }

    // Build query
    const query = { hostelId: id, isActive: true };
    if (role) query.role = role;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { roomNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const residents = await User.find(query)
      .select('name email role roomNumber phone profilePhoto createdAt')
      .sort({ name: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    ApiResponse.success(res, {
      residents,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get hostel residents error:', error);
    ApiResponse.error(res, 'Failed to get residents');
  }
};

// Get hostel statistics (Admin/Staff only)
const getHostelStatistics = async (req, res) => {
  try {
    const { id } = req.params;

    // Verify hostel exists
    const hostel = await Hostel.findById(id);
    if (!hostel) {
      return ApiResponse.notFound(res, 'Hostel not found');
    }

    // Get user statistics
    const userStats = await User.aggregate([
      { $match: { hostelId: hostel._id, isActive: true } },
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get recent activity (you can expand this based on your needs)
    const stats = {
      hostel: {
        name: hostel.name,
        totalRooms: hostel.totalRooms,
        currentOccupancy: hostel.currentOccupancy,
        occupancyPercentage: hostel.occupancyPercentage,
      },
      residents: userStats.reduce((acc, stat) => {
        acc[stat._id] = stat.count;
        return acc;
      }, {}),
    };

    ApiResponse.success(res, { stats });

  } catch (error) {
    logger.error('Get hostel statistics error:', error);
    ApiResponse.error(res, 'Failed to get statistics');
  }
};

module.exports = {
  getAllHostels,
  getHostelById,
  createHostel,
  updateHostel,
  deleteHostel,
  updateWarden,
  getHostelOccupancy,
  getHostelResidents,
  getHostelStatistics,
};
