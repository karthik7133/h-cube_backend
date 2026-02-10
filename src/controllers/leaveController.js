const { LeaveRequest, User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');
const { uploadImage, deleteImage } = require('../config/cloudinary');
const notificationService = require('../services/NotificationService');

// Apply for leave
const applyLeave = async (req, res) => {
  console.log('🟢 [LEAVES] Apply Leave Hit');
  console.log('🟢 Body:', JSON.stringify(req.body, null, 2));
  console.log('🟢 User HostelId:', req.user.hostelId);

  try {
    const { fromDate, toDate, reason, leaveType, emergencyContact } = req.body;
    const studentId = req.user._id;

    // Get hostelId from req.user (populated) or req.body
    let hostelId = req.user.hostelId ? (req.user.hostelId._id || req.user.hostelId) : null;

    if (!hostelId || hostelId.toString() === '000000000000000000000001') {
      hostelId = req.body.hostelId;
    }

    // FINAL FALLBACK for demo: use first available hostel if still placeholder
    if (!hostelId || hostelId.toString() === '000000000000000000000001') {
      hostelId = '698a33d084ca503951cd81ba'; // Use real existing hostel ID
    }

    if (!hostelId) {
      return ApiResponse.error(res, 'Hostel ID is required. Please update your profile.', 400);
    }

    const from = new Date(fromDate);
    const to = new Date(toDate);

    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      return ApiResponse.error(res, 'Invalid date format provided', 400);
    }

    // Check for overlapping leaves
    const overlappingLeave = await LeaveRequest.checkOverlap(studentId, from, to);

    if (overlappingLeave) {
      return ApiResponse.error(res, 'You already have a leave request for these dates', 400);
    }

    const leaveRequest = new LeaveRequest({
      studentId,
      hostelId,
      fromDate: from,
      toDate: to,
      reason,
      leaveType,
      emergencyContact,
    });

    // Handle document uploads
    if (req.files && req.files.length > 0) {
      const uploadPromises = req.files.map(async (file) => {
        const result = await uploadImage(file.buffer, 'leave-documents');
        return {
          url: result.url,
          publicId: result.publicId,
          type: 'medical',
        };
      });

      leaveRequest.documents = await Promise.all(uploadPromises);
    }

    await leaveRequest.save();

    await leaveRequest.populate('studentId', 'name email roomNumber');

    logger.info(`Leave request created: ${leaveRequest._id} by ${req.user.email}`);

    ApiResponse.success(res, { leaveRequest }, 'Leave request submitted successfully', 201);

  } catch (error) {
    logger.error('Apply leave error:', error);
    ApiResponse.error(res, `Server Error: ${error.message}`);
  }
};

// Get my leaves
const getMyLeaves = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, leaveType } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { studentId: req.user._id };
    if (status) query.status = status;
    if (leaveType) query.leaveType = leaveType;

    const leaves = await LeaveRequest.find(query)
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await LeaveRequest.countDocuments(query);

    ApiResponse.success(res, {
      leaves,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get my leaves error:', error);
    ApiResponse.error(res, 'Failed to get leave requests');
  }
};

// Get my leave by ID
const getMyLeaveById = async (req, res) => {
  try {
    const { id } = req.params;

    const leave = await LeaveRequest.findOne({
      _id: id,
      studentId: req.user._id,
    })
      .populate('approvedBy', 'name email');

    if (!leave) {
      return ApiResponse.notFound(res, 'Leave request not found');
    }

    ApiResponse.success(res, { leave });

  } catch (error) {
    logger.error('Get my leave by ID error:', error);
    ApiResponse.error(res, 'Failed to get leave request');
  }
};

// Cancel leave
const cancelLeave = async (req, res) => {
  try {
    const { id } = req.params;

    const leave = await LeaveRequest.findOne({
      _id: id,
      studentId: req.user._id,
    });

    if (!leave) {
      return ApiResponse.notFound(res, 'Leave request not found');
    }

    if (leave.status !== 'pending') {
      return ApiResponse.error(res, 'Only pending leave requests can be cancelled', 400);
    }

    leave.status = 'cancelled';
    await leave.save();

    logger.info(`Leave request cancelled: ${leave._id} by ${req.user.email}`);

    ApiResponse.success(res, { leave }, 'Leave request cancelled successfully');

  } catch (error) {
    logger.error('Cancel leave error:', error);
    ApiResponse.error(res, 'Failed to cancel leave request');
  }
};

// Get pending leaves (Admin only)
const getPendingLeaves = async (req, res) => {
  try {
    const { hostelId } = req.query;
    const query = { status: 'pending' };

    if (hostelId) {
      query.hostelId = hostelId;
    }

    const leaves = await LeaveRequest.find(query)
      .populate('studentId', 'name email roomNumber')
      .populate('hostelId', 'name')
      .sort({ fromDate: 1 })
      .limit(50);

    ApiResponse.success(res, { leaves });

  } catch (error) {
    logger.error('Get pending leaves error:', error);
    ApiResponse.error(res, 'Failed to get pending leave requests');
  }
};

// Get hostel leaves (Admin only)
const getHostelLeaves = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { page = 1, limit = 10, status, leaveType } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { hostelId };
    if (status) query.status = status;
    if (leaveType) query.leaveType = leaveType;

    const leaves = await LeaveRequest.find(query)
      .populate('studentId', 'name email roomNumber')
      .populate('approvedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await LeaveRequest.countDocuments(query);

    ApiResponse.success(res, {
      leaves,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get hostel leaves error:', error);
    ApiResponse.error(res, 'Failed to get leave requests');
  }
};

// Approve leave (Admin only)
const approveLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const leave = await LeaveRequest.findById(id);
    if (!leave) {
      return ApiResponse.notFound(res, 'Leave request not found');
    }

    if (leave.status !== 'pending') {
      return ApiResponse.error(res, 'Leave request is not pending', 400);
    }

    await leave.approve(req.user._id, notes);

    await leave.populate([
      { path: 'studentId', select: 'name email roomNumber' },
      { path: 'approvedBy', select: 'name email' }
    ]);

    logger.info(`Leave request approved: ${leave._id} by ${req.user.email}`);

    // Trigger Notification
    notificationService.sendNotification(leave.studentId._id || leave.studentId, {
      title: 'Leave Approved! ✅',
      message: `Your leave request from ${leave.fromDate.toLocaleDateString()} to ${leave.toDate.toLocaleDateString()} has been approved.`,
      type: 'leave',
      data: { leaveId: leave._id.toString() }
    });

    ApiResponse.success(res, { leave }, 'Leave request approved successfully');

  } catch (error) {
    logger.error('Approve leave error:', error);
    ApiResponse.error(res, 'Failed to approve leave request');
  }
};

// Reject leave (Admin only)
const rejectLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason) {
      return ApiResponse.error(res, 'Rejection reason is required', 400);
    }

    const leave = await LeaveRequest.findById(id);
    if (!leave) {
      return ApiResponse.notFound(res, 'Leave request not found');
    }

    if (leave.status !== 'pending') {
      return ApiResponse.error(res, 'Leave request is not pending', 400);
    }

    await leave.reject(req.user._id, reason);

    await leave.populate([
      { path: 'studentId', select: 'name email roomNumber' },
      { path: 'approvedBy', select: 'name email' }
    ]);

    logger.info(`Leave request rejected: ${leave._id} by ${req.user.email}`);

    // Trigger Notification
    notificationService.sendNotification(leave.studentId._id || leave.studentId, {
      title: 'Leave Rejected ❌',
      message: `Your leave request from ${leave.fromDate.toLocaleDateString()} has been rejected. Reason: ${reason}`,
      type: 'leave',
      data: { leaveId: leave._id.toString() }
    });

    ApiResponse.success(res, { leave }, 'Leave request rejected successfully');

  } catch (error) {
    logger.error('Reject leave error:', error);
    ApiResponse.error(res, 'Failed to reject leave request');
  }
};

// Get leave statistics (Admin only)
const getLeaveStats = async (req, res) => {
  try {
    const { hostelId } = req.params;

    const stats = await LeaveRequest.aggregate([
      { $match: { hostelId: mongoose.Types.ObjectId(hostelId) } },
      {
        $group: {
          _id: {
            status: '$status',
            leaveType: '$leaveType',
          },
          count: { $sum: 1 },
          avgDuration: {
            $avg: {
              $add: [
                { $subtract: ['$toDate', '$fromDate'] },
                24 * 60 * 60 * 1000 // Add 1 day to include both start and end dates
              ]
            }
          }
        }
      },
      {
        $group: {
          _id: '$_id.status',
          leaveTypes: {
            $push: {
              leaveType: '$_id.leaveType',
              count: '$count',
              avgDuration: '$avgDuration'
            }
          },
          total: { $sum: '$count' }
        }
      }
    ]);

    ApiResponse.success(res, { stats });

  } catch (error) {
    logger.error('Get leave stats error:', error);
    ApiResponse.error(res, 'Failed to get leave statistics');
  }
};

// Get leave by ID (Common)
const getLeaveById = async (req, res) => {
  try {
    const { id } = req.params;

    let leave;

    if (req.user.role === 'student') {
      leave = await LeaveRequest.findOne({
        _id: id,
        studentId: req.user._id,
      });
    } else if (req.user.role === 'admin') {
      leave = await LeaveRequest.findById(id);
    }

    if (!leave) {
      return ApiResponse.notFound(res, 'Leave request not found');
    }

    await leave.populate([
      { path: 'studentId', select: 'name email roomNumber' },
      { path: 'approvedBy', select: 'name email' }
    ]);

    ApiResponse.success(res, { leave });

  } catch (error) {
    logger.error('Get leave by ID error:', error);
    ApiResponse.error(res, 'Failed to get leave request');
  }
};

module.exports = {
  applyLeave,
  getMyLeaves,
  getMyLeaveById,
  cancelLeave,
  getPendingLeaves,
  getHostelLeaves,
  approveLeave,
  rejectLeave,
  getLeaveStats,
  getLeaveById,
};
