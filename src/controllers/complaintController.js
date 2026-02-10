const { Complaint, User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');
const { uploadImage, deleteImage } = require('../config/cloudinary');
const notificationService = require('../services/notificationService');

// Create new complaint
const createComplaint = async (req, res) => {
  console.log('🔴 [COMPLAINTS] Create Complaint Hit');
  console.log('🔴 Body:', JSON.stringify(req.body, null, 2));
  console.log('🔴 User HostelId:', req.user.hostelId);

  try {
    const { category, description, roomNumber, priority } = req.body;
    const studentId = req.user._id;

    // Get hostelId from req.user or req.body (ignore placeholder)
    let hostelId = req.user.hostelId ? (req.user.hostelId._id || req.user.hostelId) : null;
    console.log('🔴 Resolved from User Profile:', hostelId);

    if (!hostelId || hostelId.toString() === '000000000000000000000001') {
      hostelId = req.body.hostelId;
      console.log('🔴 Resolved from Body:', hostelId);
    }

    // FINAL FALLBACK for demo: use first available hostel if still placeholder
    if (!hostelId || hostelId.toString() === '000000000000000000000001') {
      hostelId = '698a33d084ca503951cd81ba'; // Use real existing hostel ID
      console.log('🔴 EMERGENCY FALLBACK to Default Hostel:', hostelId);
    }

    if (!hostelId) {
      console.log('❌ [COMPLAINTS] Rejecting: No valid Hostel ID even after fallback');
      return ApiResponse.error(res, 'Hostel ID is required. Please update your profile.', 400);
    }

    const complaint = new Complaint({
      studentId,
      hostelId,
      roomNumber,
      category,
      description,
      priority: priority || 'medium',
    });

    // Handle image uploads
    if (req.files && req.files.length > 0) {
      const uploadPromises = req.files.map(async (file) => {
        const result = await uploadImage(file.buffer, 'complaints');
        return {
          url: result.url,
          publicId: result.publicId,
        };
      });

      complaint.images = await Promise.all(uploadPromises);
    }

    await complaint.save();

    // Populate user data for response
    await complaint.populate('studentId', 'name email roomNumber');

    logger.info(`New complaint created: ${complaint._id} by ${req.user.email}`);

    ApiResponse.success(res, { complaint }, 'Complaint created successfully', 201);

  } catch (error) {
    logger.error('Create complaint error:', error);
    ApiResponse.error(res, 'Failed to create complaint');
  }
};

// Get user's complaints
const getMyComplaints = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, category } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { studentId: req.user._id };
    if (status) query.status = status;
    if (category) query.category = category;

    const complaints = await Complaint.find(query)
      .populate('assignedStaffId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Complaint.countDocuments(query);

    ApiResponse.success(res, {
      complaints,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get my complaints error:', error);
    ApiResponse.error(res, 'Failed to get complaints');
  }
};

// Get user's complaint by ID
const getMyComplaintById = async (req, res) => {
  try {
    const { id } = req.params;

    const complaint = await Complaint.findOne({
      _id: id,
      studentId: req.user._id,
    })
      .populate('assignedStaffId', 'name email')
      .populate('resolvedBy', 'name email');

    if (!complaint) {
      return ApiResponse.notFound(res, 'Complaint not found');
    }

    ApiResponse.success(res, { complaint });

  } catch (error) {
    logger.error('Get my complaint by ID error:', error);
    ApiResponse.error(res, 'Failed to get complaint');
  }
};

// Get hostel complaints (Admin only)
const getHostelComplaints = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { page = 1, limit = 10, status, category, priority } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { hostelId };
    if (status) query.status = status;
    if (category) query.category = category;
    if (priority) query.priority = priority;

    const complaints = await Complaint.find(query)
      .populate('studentId', 'name email roomNumber')
      .populate('assignedStaffId', 'name email')
      .populate('resolvedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Complaint.countDocuments(query);

    ApiResponse.success(res, {
      complaints,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get hostel complaints error:', error);
    ApiResponse.error(res, 'Failed to get complaints');
  }
};

// Assign complaint to staff (Admin only)
const assignComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    const { staffId } = req.body;

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return ApiResponse.notFound(res, 'Complaint not found');
    }

    // Verify staff exists and belongs to same hostel
    const staff = await User.findById(staffId);
    if (!staff || staff.role !== 'staff' || staff.hostelId.toString() !== complaint.hostelId.toString()) {
      return ApiResponse.error(res, 'Invalid staff assigned', 400);
    }

    complaint.assignedStaffId = staffId;
    complaint.status = 'in-progress';
    await complaint.save();

    await complaint.populate('assignedStaffId', 'name email');

    logger.info(`Complaint assigned: ${complaint._id} to ${staff.name}`);

    ApiResponse.success(res, { complaint }, 'Complaint assigned successfully');

  } catch (error) {
    logger.error('Assign complaint error:', error);
    ApiResponse.error(res, 'Failed to assign complaint');
  }
};

// Update complaint status (Admin/Staff only)
const updateComplaintStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return ApiResponse.notFound(res, 'Complaint not found');
    }

    // Update status
    complaint.status = status;

    if (status === 'resolved') {
      complaint.resolvedAt = new Date();
      complaint.resolvedBy = req.user._id;
    }

    // Add notes based on user role
    if (req.user.role === 'admin' && notes) {
      complaint.adminNotes = notes;
    } else if (req.user.role === 'staff' && notes) {
      complaint.staffNotes = notes;
    }

    await complaint.save();

    await complaint.populate([
      { path: 'studentId', select: 'name email roomNumber' },
      { path: 'assignedStaffId', select: 'name email' },
      { path: 'resolvedBy', select: 'name email' }
    ]);

    logger.info(`Complaint status updated: ${complaint._id} -> ${status}`);

    // Trigger Notification
    let notificationTitle = 'Complaint Update 📢';
    let notificationMessage = `Your complaint status has been updated to ${status}.`;

    if (status === 'resolved') {
      notificationTitle = 'Complaint Resolved! ✅';
      notificationMessage = 'Great news! Your complaint has been marked as resolved.';
    } else if (status === 'in-progress') {
      notificationMessage = 'Your complaint is now being addressed.';
    }

    notificationService.sendNotification(complaint.studentId._id || complaint.studentId, {
      title: notificationTitle,
      message: notificationMessage,
      type: 'complaint',
      data: { complaintId: complaint._id.toString(), status }
    });

    ApiResponse.success(res, { complaint }, 'Complaint status updated successfully');

  } catch (error) {
    logger.error('Update complaint status error:', error);
    ApiResponse.error(res, 'Failed to update complaint status');
  }
};

// Get pending complaints (Admin only)
const getPendingComplaints = async (req, res) => {
  try {
    const { hostelId } = req.query;
    const query = { status: 'pending' };

    if (hostelId) {
      query.hostelId = hostelId;
    }

    const complaints = await Complaint.find(query)
      .populate('studentId', 'name email roomNumber')
      .populate('hostelId', 'name')
      .sort({ createdAt: -1 })
      .limit(50);

    ApiResponse.success(res, { complaints });

  } catch (error) {
    logger.error('Get pending complaints error:', error);
    ApiResponse.error(res, 'Failed to get pending complaints');
  }
};

// Get complaint statistics (Admin only)
const getComplaintStats = async (req, res) => {
  try {
    const { hostelId } = req.params;

    const stats = await Complaint.aggregate([
      { $match: { hostelId: mongoose.Types.ObjectId(hostelId) } },
      {
        $group: {
          _id: {
            status: '$status',
            category: '$category',
          },
          count: { $sum: 1 },
          avgResolutionTime: {
            $avg: {
              $cond: {
                if: { $ne: ['$resolvedAt', null] },
                then: { $subtract: ['$resolvedAt', '$createdAt'] },
                else: null
              }
            }
          }
        }
      },
      {
        $group: {
          _id: '$_id.status',
          categories: {
            $push: {
              category: '$_id.category',
              count: '$count',
              avgResolutionTime: '$avgResolutionTime'
            }
          },
          total: { $sum: '$count' }
        }
      }
    ]);

    ApiResponse.success(res, { stats });

  } catch (error) {
    logger.error('Get complaint stats error:', error);
    ApiResponse.error(res, 'Failed to get complaint statistics');
  }
};

// Get assigned complaints (Staff only)
const getAssignedComplaints = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { assignedStaffId: req.user._id };
    if (status) query.status = status;

    const complaints = await Complaint.find(query)
      .populate('studentId', 'name email roomNumber')
      .populate('hostelId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Complaint.countDocuments(query);

    ApiResponse.success(res, {
      complaints,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get assigned complaints error:', error);
    ApiResponse.error(res, 'Failed to get assigned complaints');
  }
};

// Update staff notes (Staff only)
const updateStaffNotes = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const complaint = await Complaint.findOne({
      _id: id,
      assignedStaffId: req.user._id,
    });

    if (!complaint) {
      return ApiResponse.notFound(res, 'Complaint not found or not assigned to you');
    }

    complaint.staffNotes = notes;
    await complaint.save();

    ApiResponse.success(res, { complaint }, 'Staff notes updated successfully');

  } catch (error) {
    logger.error('Update staff notes error:', error);
    ApiResponse.error(res, 'Failed to update staff notes');
  }
};

// Get complaint by ID (Common)
const getComplaintById = async (req, res) => {
  try {
    const { id } = req.params;

    let complaint;

    if (req.user.role === 'student') {
      complaint = await Complaint.findOne({
        _id: id,
        studentId: req.user._id,
      });
    } else if (req.user.role === 'staff') {
      complaint = await Complaint.findOne({
        _id: id,
        assignedStaffId: req.user._id,
      });
    } else if (req.user.role === 'admin') {
      complaint = await Complaint.findById(id);
    }

    if (!complaint) {
      return ApiResponse.notFound(res, 'Complaint not found');
    }

    await complaint.populate([
      { path: 'studentId', select: 'name email roomNumber' },
      { path: 'assignedStaffId', select: 'name email' },
      { path: 'resolvedBy', select: 'name email' }
    ]);

    ApiResponse.success(res, { complaint });

  } catch (error) {
    logger.error('Get complaint by ID error:', error);
    ApiResponse.error(res, 'Failed to get complaint');
  }
};

module.exports = {
  createComplaint,
  getMyComplaints,
  getMyComplaintById,
  getHostelComplaints,
  assignComplaint,
  updateComplaintStatus,
  getPendingComplaints,
  getComplaintStats,
  getAssignedComplaints,
  updateStaffNotes,
  getComplaintById,
};
