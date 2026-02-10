const { VisitorLog, User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');

// Add visitor
const addVisitor = async (req, res) => {
  try {
    const {
      visitorName,
      visitorPhone,
      visitorEmail,
      purpose,
      relationship,
      expectedOutTime,
      idProof,
      idProofNumber,
      itemsCarried,
      notes
    } = req.body;

    const studentId = req.user._id;
    const hostelId = req.user.hostelId._id;

    const visitor = new VisitorLog({
      studentId,
      hostelId,
      visitorName,
      visitorPhone,
      visitorEmail,
      purpose,
      relationship,
      expectedOutTime: new Date(expectedOutTime),
      idProof,
      idProofNumber,
      itemsCarried,
      notes,
    });

    await visitor.save();

    await visitor.populate([
      { path: 'studentId', select: 'name roomNumber' },
      { path: 'approvedBy', select: 'name' }
    ]);

    logger.info(`Visitor added: ${visitor._id} by ${req.user.email}`);

    ApiResponse.success(res, { visitor }, 'Visitor added successfully', 201);

  } catch (error) {
    logger.error('Add visitor error:', error);
    ApiResponse.error(res, 'Failed to add visitor');
  }
};

// Get my visitors
const getMyVisitors = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, relationship } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { studentId: req.user._id };
    if (status) query.status = status;
    if (relationship) query.relationship = relationship;

    const visitors = await VisitorLog.find(query)
      .sort({ inTime: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await VisitorLog.countDocuments(query);

    ApiResponse.success(res, {
      visitors,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get my visitors error:', error);
    ApiResponse.error(res, 'Failed to get visitors');
  }
};

// Checkout visitor
const checkoutVisitor = async (req, res) => {
  try {
    const { id } = req.params;

    const visitor = await VisitorLog.findOne({
      _id: id,
      studentId: req.user._id,
    });

    if (!visitor) {
      return ApiResponse.notFound(res, 'Visitor not found');
    }

    if (visitor.status !== 'active') {
      return ApiResponse.error(res, 'Visitor is already checked out', 400);
    }

    await visitor.checkOut(req.user._id);

    await visitor.populate([
      { path: 'studentId', select: 'name roomNumber' },
      { path: 'checkoutBy', select: 'name' }
    ]);

    logger.info(`Visitor checked out: ${visitor._id} by ${req.user.email}`);

    ApiResponse.success(res, { visitor }, 'Visitor checked out successfully');

  } catch (error) {
    logger.error('Checkout visitor error:', error);
    ApiResponse.error(res, 'Failed to checkout visitor');
  }
};

// Get active visitors (Admin only)
const getActiveVisitors = async (req, res) => {
  try {
    const { hostelId } = req.params;

    const visitors = await VisitorLog.getActiveVisitors(hostelId);

    ApiResponse.success(res, { visitors });

  } catch (error) {
    logger.error('Get active visitors error:', error);
    ApiResponse.error(res, 'Failed to get active visitors');
  }
};

// Get overstaying visitors (Admin only)
const getOverstayingVisitors = async (req, res) => {
  try {
    const { hostelId } = req.params;

    const visitors = await VisitorLog.getOverstayingVisitors(hostelId);

    ApiResponse.success(res, { visitors });

  } catch (error) {
    logger.error('Get overstaying visitors error:', error);
    ApiResponse.error(res, 'Failed to get overstaying visitors');
  }
};

// Get hostel visitors (Admin only)
const getHostelVisitors = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { page = 1, limit = 10, status, relationship, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { hostelId };
    if (status) query.status = status;
    if (relationship) query.relationship = relationship;
    if (startDate || endDate) {
      query.inTime = {};
      if (startDate) query.inTime.$gte = new Date(startDate);
      if (endDate) query.inTime.$lte = new Date(endDate);
    }

    const visitors = await VisitorLog.find(query)
      .populate('studentId', 'name roomNumber')
      .populate('approvedBy', 'name')
      .populate('checkoutBy', 'name')
      .sort({ inTime: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await VisitorLog.countDocuments(query);

    ApiResponse.success(res, {
      visitors,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get hostel visitors error:', error);
    ApiResponse.error(res, 'Failed to get visitors');
  }
};

// Get visitor statistics (Admin only)
const getVisitorStats = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    const stats = await VisitorLog.getStatistics(hostelId, start, end);

    ApiResponse.success(res, { stats });

  } catch (error) {
    logger.error('Get visitor stats error:', error);
    ApiResponse.error(res, 'Failed to get visitor statistics');
  }
};

// Get visitor by ID
const getVisitorById = async (req, res) => {
  try {
    const { id } = req.params;

    let visitor;
    
    if (req.user.role === 'student') {
      visitor = await VisitorLog.findOne({
        _id: id,
        studentId: req.user._id,
      });
    } else if (req.user.role === 'admin') {
      visitor = await VisitorLog.findById(id);
    }

    if (!visitor) {
      return ApiResponse.notFound(res, 'Visitor not found');
    }

    await visitor.populate([
      { path: 'studentId', select: 'name roomNumber' },
      { path: 'approvedBy', select: 'name' },
      { path: 'checkoutBy', select: 'name' }
    ]);

    ApiResponse.success(res, { visitor });

  } catch (error) {
    logger.error('Get visitor by ID error:', error);
    ApiResponse.error(res, 'Failed to get visitor');
  }
};

// Search visitor by phone
const searchVisitorByPhone = async (req, res) => {
  try {
    const { phone } = req.params;

    let query = { visitorPhone: phone };
    
    // Students can only search their own visitors
    if (req.user.role === 'student') {
      query.studentId = req.user._id;
    }

    const visitors = await VisitorLog.find(query)
      .populate('studentId', 'name roomNumber')
      .sort({ inTime: -1 })
      .limit(10);

    ApiResponse.success(res, { visitors });

  } catch (error) {
    logger.error('Search visitor by phone error:', error);
    ApiResponse.error(res, 'Failed to search visitors');
  }
};

// Approve visitor (Admin only)
const approveVisitor = async (req, res) => {
  try {
    const { id } = req.params;

    const visitor = await VisitorLog.findById(id);
    if (!visitor) {
      return ApiResponse.notFound(res, 'Visitor not found');
    }

    visitor.approvedBy = req.user._id;
    await visitor.save();

    await visitor.populate([
      { path: 'studentId', select: 'name roomNumber' },
      { path: 'approvedBy', select: 'name' }
    ]);

    logger.info(`Visitor approved: ${visitor._id} by ${req.user.email}`);

    ApiResponse.success(res, { visitor }, 'Visitor approved successfully');

  } catch (error) {
    logger.error('Approve visitor error:', error);
    ApiResponse.error(res, 'Failed to approve visitor');
  }
};

module.exports = {
  addVisitor,
  getMyVisitors,
  checkoutVisitor,
  getActiveVisitors,
  getOverstayingVisitors,
  getHostelVisitors,
  getVisitorStats,
  getVisitorById,
  searchVisitorByPhone,
  approveVisitor,
};
