const { MessFeedback, User } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');
const { uploadImage, deleteImage } = require('../config/cloudinary');

// Submit mess feedback
const submitFeedback = async (req, res) => {
  console.log('🟡 [FEEDBACK] Submit Feedback Hit');
  console.log('🟡 Body:', JSON.stringify(req.body, null, 2));
  console.log('🟡 User HostelId:', req.user.hostelId);

  try {
    const { date, mealType, foodQuality, cleanliness, taste, quantity, service, comment } = req.body;
    const studentId = req.user._id;

    // Get hostelId from req.user or req.body (ignore placeholder)
    let hostelId = req.user.hostelId ? (req.user.hostelId._id || req.user.hostelId) : null;
    console.log('🟡 Resolved from User Profile:', hostelId);

    if (!hostelId || hostelId.toString() === '000000000000000000000001') {
      hostelId = req.body.hostelId;
      console.log('🟡 Resolved from Body:', hostelId);
    }

    // FINAL FALLBACK for demo: use first available hostel if still placeholder
    if (!hostelId || hostelId.toString() === '000000000000000000000001') {
      hostelId = '698a33d084ca503951cd81ba'; // Use real existing hostel ID
      console.log('🟡 EMERGENCY FALLBACK to Default Hostel:', hostelId);
    }

    if (!hostelId) {
      console.log('❌ [FEEDBACK] Rejecting: No valid Hostel ID even after fallback');
      return ApiResponse.error(res, 'Hostel ID is required.', 400);
    }

    // Check if user already submitted feedback for this meal
    const existingFeedback = await MessFeedback.findOne({
      studentId,
      date: new Date(date),
      mealType,
    });

    if (existingFeedback) {
      return ApiResponse.error(res, 'You have already submitted feedback for this meal', 400);
    }

    const feedback = new MessFeedback({
      studentId,
      hostelId,
      date: new Date(date),
      mealType,
      foodQuality,
      cleanliness,
      taste,
      quantity,
      service,
      comment,
    });

    // Handle image uploads
    if (req.files && req.files.length > 0) {
      const uploadPromises = req.files.map(async (file) => {
        const result = await uploadImage(file.buffer, 'mess-feedback');
        return {
          url: result.url,
          publicId: result.publicId,
        };
      });

      feedback.images = await Promise.all(uploadPromises);
    }

    await feedback.save();

    await feedback.populate('studentId', 'name roomNumber');

    logger.info(`Mess feedback submitted: ${feedback._id} by ${req.user.email}`);

    ApiResponse.success(res, { feedback }, 'Feedback submitted successfully', 201);

  } catch (error) {
    logger.error('Submit feedback error:', error);
    ApiResponse.error(res, 'Failed to submit feedback');
  }
};

// Get my feedbacks
const getMyFeedbacks = async (req, res) => {
  try {
    const { page = 1, limit = 10, mealType, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { studentId: req.user._id };
    if (mealType) query.mealType = mealType;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const feedbacks = await MessFeedback.find(query)
      .sort({ date: -1, mealType: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await MessFeedback.countDocuments(query);

    ApiResponse.success(res, {
      feedbacks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get my feedbacks error:', error);
    ApiResponse.error(res, 'Failed to get feedbacks');
  }
};

// Get my today's feedback
const getMyTodayFeedback = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const feedbacks = await MessFeedback.find({
      studentId: req.user._id,
      date: {
        $gte: today,
        $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000)
      }
    }).sort({ mealType: 1 });

    ApiResponse.success(res, { feedbacks });

  } catch (error) {
    logger.error('Get my today feedback error:', error);
    ApiResponse.error(res, 'Failed to get today\'s feedback');
  }
};

// Get feedback analytics (Admin only)
const getFeedbackAnalytics = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    const analytics = await MessFeedback.getAnalytics(hostelId, start, end);

    ApiResponse.success(res, { analytics });

  } catch (error) {
    logger.error('Get feedback analytics error:', error);
    ApiResponse.error(res, 'Failed to get feedback analytics');
  }
};

// Get feedback trends (Admin only)
const getFeedbackTrends = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { months = 6 } = req.query;

    const trends = await MessFeedback.getMonthlyTrends(hostelId, parseInt(months));

    ApiResponse.success(res, { trends });

  } catch (error) {
    logger.error('Get feedback trends error:', error);
    ApiResponse.error(res, 'Failed to get feedback trends');
  }
};

// Get hostel feedbacks (Admin only)
const getHostelFeedbacks = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { page = 1, limit = 10, mealType, startDate, endDate, minRating, maxRating } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { hostelId };
    if (mealType) query.mealType = mealType;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    if (minRating || maxRating) {
      query.overallRating = {};
      if (minRating) query.overallRating.$gte = parseFloat(minRating);
      if (maxRating) query.overallRating.$lte = parseFloat(maxRating);
    }

    const feedbacks = await MessFeedback.find(query)
      .populate('studentId', 'name roomNumber')
      .sort({ date: -1, mealType: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await MessFeedback.countDocuments(query);

    ApiResponse.success(res, {
      feedbacks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get hostel feedbacks error:', error);
    ApiResponse.error(res, 'Failed to get feedbacks');
  }
};

// Get feedback reports (Admin only)
const getFeedbackReports = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { reportType = 'weekly', startDate, endDate } = req.query;

    let start, end;

    if (startDate && endDate) {
      start = new Date(startDate);
      end = new Date(endDate);
    } else {
      // Default to last week
      end = new Date();
      start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    const reports = await MessFeedback.aggregate([
      {
        $match: {
          hostelId: mongoose.Types.ObjectId(hostelId),
          date: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
            mealType: "$mealType"
          },
          avgFoodQuality: { $avg: "$foodQuality" },
          avgCleanliness: { $avg: "$cleanliness" },
          avgTaste: { $avg: "$taste" },
          avgQuantity: { $avg: "$quantity" },
          avgService: { $avg: "$service" },
          totalFeedbacks: { $sum: 1 },
          overallRating: {
            $avg: {
              $avg: ["$foodQuality", "$cleanliness", "$taste", "$quantity", "$service"]
            }
          }
        }
      },
      {
        $group: {
          _id: "$_id.date",
          meals: {
            $push: {
              mealType: "$_id.mealType",
              avgFoodQuality: "$avgFoodQuality",
              avgCleanliness: "$avgCleanliness",
              avgTaste: "$avgTaste",
              avgQuantity: "$avgQuantity",
              avgService: "$avgService",
              totalFeedbacks: "$totalFeedbacks",
              overallRating: "$overallRating"
            }
          },
          dailyOverallRating: { $avg: "$overallRating" },
          totalDailyFeedbacks: { $sum: "$totalFeedbacks" }
        }
      },
      {
        $sort: { "_id.date": -1 }
      }
    ]);

    ApiResponse.success(res, { reports });

  } catch (error) {
    logger.error('Get feedback reports error:', error);
    ApiResponse.error(res, 'Failed to get feedback reports');
  }
};

// Get daily feedback
const getDailyFeedback = async (req, res) => {
  try {
    const { hostelId, date } = req.params;

    const feedbacks = await MessFeedback.find({
      hostelId,
      date: new Date(date),
    })
      .populate('studentId', 'name roomNumber')
      .sort({ mealType: 1 });

    ApiResponse.success(res, { feedbacks });

  } catch (error) {
    logger.error('Get daily feedback error:', error);
    ApiResponse.error(res, 'Failed to get daily feedback');
  }
};

// Get meal feedback
const getMealFeedback = async (req, res) => {
  try {
    const { hostelId, mealType } = req.params;
    const { page = 1, limit = 10, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { hostelId, mealType };
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const feedbacks = await MessFeedback.find(query)
      .populate('studentId', 'name roomNumber')
      .sort({ date: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await MessFeedback.countDocuments(query);

    ApiResponse.success(res, {
      feedbacks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get meal feedback error:', error);
    ApiResponse.error(res, 'Failed to get meal feedback');
  }
};

module.exports = {
  submitFeedback,
  getMyFeedbacks,
  getMyTodayFeedback,
  getFeedbackAnalytics,
  getFeedbackTrends,
  getHostelFeedbacks,
  getFeedbackReports,
  getDailyFeedback,
  getMealFeedback,
};
