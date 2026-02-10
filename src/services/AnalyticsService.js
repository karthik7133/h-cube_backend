const { Complaint, MaintenanceTask, LeaveRequest, MessFeedback, ExcessFood, FoodClaim, VisitorLog, User } = require('../models');
const logger = require('../utils/logger');

class AnalyticsService {
  /**
   * Get comprehensive dashboard statistics for admin
   */
  static async getDashboardStats(hostelId) {
    try {
      const today = new Date();
      const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);

      const [
        userStats,
        complaintStats,
        maintenanceStats,
        leaveStats,
        feedbackStats,
        foodStats,
        visitorStats
      ] = await Promise.all([
        this.getUserStats(hostelId),
        this.getComplaintStats(hostelId, thisMonth),
        this.getMaintenanceStats(hostelId, thisMonth),
        this.getLeaveStats(hostelId, thisMonth),
        this.getFeedbackStats(hostelId, thisMonth),
        this.getFoodStats(hostelId, thisMonth),
        this.getVisitorStats(hostelId, thisMonth)
      ]);

      return {
        users: userStats,
        complaints: complaintStats,
        maintenance: maintenanceStats,
        leaves: leaveStats,
        feedback: feedbackStats,
        food: foodStats,
        visitors: visitorStats,
        period: {
          from: thisMonth,
          to: today
        }
      };
    } catch (error) {
      logger.error('Get dashboard stats error:', error);
      throw error;
    }
  }

  /**
   * Get user statistics
   */
  static async getUserStats(hostelId) {
    try {
      const stats = await User.aggregate([
        { $match: { hostelId: mongoose.Types.ObjectId(hostelId), isActive: true } },
        {
          $group: {
            _id: '$role',
            count: { $sum: 1 }
          }
        }
      ]);

      const totalUsers = await User.countDocuments({ 
        hostelId, 
        isActive: true 
      });

      const newUsersThisMonth = await User.countDocuments({
        hostelId,
        isActive: true,
        createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) }
      });

      return {
        total: totalUsers,
        newThisMonth: newUsersThisMonth,
        byRole: stats.reduce((acc, stat) => {
          acc[stat._id] = stat.count;
          return acc;
        }, {})
      };
    } catch (error) {
      logger.error('Get user stats error:', error);
      throw error;
    }
  }

  /**
   * Get complaint statistics
   */
  static async getComplaintStats(hostelId, startDate) {
    try {
      const stats = await Complaint.aggregate([
        {
          $match: {
            hostelId: mongoose.Types.ObjectId(hostelId),
            createdAt: { $gte: startDate }
          }
        },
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

      const pendingCount = await Complaint.countDocuments({
        hostelId,
        status: 'pending'
      });

      return {
        total: stats.reduce((sum, stat) => sum + stat.total, 0),
        pending: pendingCount,
        breakdown: stats
      };
    } catch (error) {
      logger.error('Get complaint stats error:', error);
      throw error;
    }
  }

  /**
   * Get maintenance statistics
   */
  static async getMaintenanceStats(hostelId, startDate) {
    try {
      const stats = await MaintenanceTask.aggregate([
        {
          $match: {
            hostelId: mongoose.Types.ObjectId(hostelId),
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: {
              status: '$status',
              category: '$category',
            },
            count: { $sum: 1 },
            avgCompletionTime: {
              $avg: {
                $cond: {
                  if: { $ne: ['$completedAt', null] },
                  then: { $subtract: ['$completedAt', '$scheduledDate'] },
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
                avgCompletionTime: '$avgCompletionTime'
              }
            },
            total: { $sum: '$count' }
          }
        }
      ]);

      const overdueCount = await MaintenanceTask.countDocuments({
        hostelId,
        status: 'pending',
        scheduledDate: { $lt: new Date() }
      });

      return {
        total: stats.reduce((sum, stat) => sum + stat.total, 0),
        overdue: overdueCount,
        breakdown: stats
      };
    } catch (error) {
      logger.error('Get maintenance stats error:', error);
      throw error;
    }
  }

  /**
   * Get leave statistics
   */
  static async getLeaveStats(hostelId, startDate) {
    try {
      const stats = await LeaveRequest.aggregate([
        {
          $match: {
            hostelId: mongoose.Types.ObjectId(hostelId),
            createdAt: { $gte: startDate }
          }
        },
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
                  24 * 60 * 60 * 1000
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

      const pendingCount = await LeaveRequest.countDocuments({
        hostelId,
        status: 'pending'
      });

      const currentlyOnLeave = await LeaveRequest.countDocuments({
        hostelId,
        status: 'approved',
        fromDate: { $lte: new Date() },
        toDate: { $gte: new Date() }
      });

      return {
        total: stats.reduce((sum, stat) => sum + stat.total, 0),
        pending: pendingCount,
        currentlyOnLeave,
        breakdown: stats
      };
    } catch (error) {
      logger.error('Get leave stats error:', error);
      throw error;
    }
  }

  /**
   * Get feedback statistics
   */
  static async getFeedbackStats(hostelId, startDate) {
    try {
      const stats = await MessFeedback.aggregate([
        {
          $match: {
            hostelId: mongoose.Types.ObjectId(hostelId),
            date: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: {
              mealType: '$mealType',
            },
            avgFoodQuality: { $avg: '$foodQuality' },
            avgCleanliness: { $avg: '$cleanliness' },
            avgTaste: { $avg: '$taste' },
            avgQuantity: { $avg: '$quantity' },
            avgService: { $avg: '$service' },
            totalFeedbacks: { $sum: 1 },
            overallRating: {
              $avg: {
                $avg: ['$foodQuality', '$cleanliness', '$taste', '$quantity', '$service']
              }
            }
          }
        }
      ]);

      const totalFeedbacks = await MessFeedback.countDocuments({
        hostelId,
        date: { $gte: startDate }
      });

      return {
        total: totalFeedbacks,
        byMealType: stats,
        overallRating: stats.length > 0 
          ? stats.reduce((sum, stat) => sum + stat.overallRating, 0) / stats.length 
          : 0
      };
    } catch (error) {
      logger.error('Get feedback stats error:', error);
      throw error;
    }
  }

  /**
   * Get food statistics
   */
  static async getFoodStats(hostelId, startDate) {
    try {
      const foodStats = await ExcessFood.aggregate([
        {
          $match: {
            hostelId: mongoose.Types.ObjectId(hostelId),
            createdAt: { $gte: startDate }
          }
        },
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

      const claimStats = await FoodClaim.aggregate([
        {
          $lookup: {
            from: 'excessfoods',
            localField: 'foodId',
            foreignField: '_id',
            as: 'food'
          }
        },
        {
          $match: {
            'food.hostelId': mongoose.Types.ObjectId(hostelId),
            claimTime: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: '$claimType',
            count: { $sum: 1 },
            totalClaimedQuantity: { $sum: '$claimedQuantity' }
          }
        }
      ]);

      return {
        food: foodStats,
        claims: claimStats,
        wasteReductionRate: this.calculateWasteReductionRate(foodStats)
      };
    } catch (error) {
      logger.error('Get food stats error:', error);
      throw error;
    }
  }

  /**
   * Get visitor statistics
   */
  static async getVisitorStats(hostelId, startDate) {
    try {
      const stats = await VisitorLog.aggregate([
        {
          $match: {
            hostelId: mongoose.Types.ObjectId(hostelId),
            inTime: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: {
              status: '$status',
              relationship: '$relationship',
            },
            count: { $sum: 1 },
            avgVisitDuration: {
              $avg: {
                $cond: {
                  if: { $ne: ['$outTime', null] },
                  then: { $subtract: ['$outTime', '$inTime'] },
                  else: null
                }
              }
            }
          }
        },
        {
          $group: {
            _id: '$_id.status',
            relationships: {
              $push: {
                relationship: '$_id.relationship',
                count: '$count',
                avgVisitDuration: '$avgVisitDuration'
              }
            },
            total: { $sum: '$count' }
          }
        }
      ]);

      const activeVisitors = await VisitorLog.countDocuments({
        hostelId,
        status: 'active'
      });

      return {
        total: stats.reduce((sum, stat) => sum + stat.total, 0),
        active: activeVisitors,
        breakdown: stats
      };
    } catch (error) {
      logger.error('Get visitor stats error:', error);
      throw error;
    }
  }

  /**
   * Calculate waste reduction rate
   */
  static calculateWasteReductionRate(foodStats) {
    try {
      const available = foodStats.find(stat => stat._id === 'available');
      const claimed = foodStats.find(stat => stat._id === 'claimed');
      
      if (!available && !claimed) return 0;
      
      const totalQuantity = (available?.totalQuantity || 0) + (claimed?.totalQuantity || 0);
      const claimedQuantity = claimed?.totalQuantity || 0;
      
      return totalQuantity > 0 ? (claimedQuantity / totalQuantity) * 100 : 0;
    } catch (error) {
      logger.error('Calculate waste reduction rate error:', error);
      return 0;
    }
  }

  /**
   * Get monthly trends for all modules
   */
  static async getMonthlyTrends(hostelId, months = 6) {
    try {
      const startDate = new Date();
      startDate.setMonth(startDate.getMonth() - months);

      const [
        complaintTrends,
        maintenanceTrends,
        leaveTrends,
        feedbackTrends,
        foodTrends,
        visitorTrends
      ] = await Promise.all([
        this.getMonthlyComplaintTrends(hostelId, startDate),
        this.getMonthlyMaintenanceTrends(hostelId, startDate),
        this.getMonthlyLeaveTrends(hostelId, startDate),
        this.getMonthlyFeedbackTrends(hostelId, startDate),
        this.getMonthlyFoodTrends(hostelId, startDate),
        this.getMonthlyVisitorTrends(hostelId, startDate)
      ]);

      return {
        complaints: complaintTrends,
        maintenance: maintenanceTrends,
        leaves: leaveTrends,
        feedback: feedbackTrends,
        food: foodTrends,
        visitors: visitorTrends
      };
    } catch (error) {
      logger.error('Get monthly trends error:', error);
      throw error;
    }
  }

  /**
   * Get monthly complaint trends
   */
  static async getMonthlyComplaintTrends(hostelId, startDate) {
    return await Complaint.aggregate([
      {
        $match: {
          hostelId: mongoose.Types.ObjectId(hostelId),
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.month',
          statuses: {
            $push: {
              status: '$_id.status',
              count: '$count'
            }
          },
          total: { $sum: '$count' }
        }
      },
      {
        $sort: { "_id.month": 1 }
      }
    ]);
  }

  /**
   * Get monthly maintenance trends
   */
  static async getMonthlyMaintenanceTrends(hostelId, startDate) {
    return await MaintenanceTask.aggregate([
      {
        $match: {
          hostelId: mongoose.Types.ObjectId(hostelId),
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.month',
          statuses: {
            $push: {
              status: '$_id.status',
              count: '$count'
            }
          },
          total: { $sum: '$count' }
        }
      },
      {
        $sort: { "_id.month": 1 }
      }
    ]);
  }

  /**
   * Get monthly leave trends
   */
  static async getMonthlyLeaveTrends(hostelId, startDate) {
    return await LeaveRequest.aggregate([
      {
        $match: {
          hostelId: mongoose.Types.ObjectId(hostelId),
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.month',
          statuses: {
            $push: {
              status: '$_id.status',
              count: '$count'
            }
          },
          total: { $sum: '$count' }
        }
      },
      {
        $sort: { "_id.month": 1 }
      }
    ]);
  }

  /**
   * Get monthly feedback trends
   */
  static async getMonthlyFeedbackTrends(hostelId, startDate) {
    return await MessFeedback.aggregate([
      {
        $match: {
          hostelId: mongoose.Types.ObjectId(hostelId),
          date: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: "%Y-%m", date: "$date" } }
          },
          avgOverallRating: {
            $avg: {
              $avg: ['$foodQuality', '$cleanliness', '$taste', '$quantity', '$service']
            }
          },
          totalFeedbacks: { $sum: 1 }
        }
      },
      {
        $sort: { "_id.month": 1 }
      }
    ]);
  }

  /**
   * Get monthly food trends
   */
  static async getMonthlyFoodTrends(hostelId, startDate) {
    return await ExcessFood.aggregate([
      {
        $match: {
          hostelId: mongoose.Types.ObjectId(hostelId),
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            status: '$status'
          },
          count: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' }
        }
      },
      {
        $group: {
          _id: '$_id.month',
          statuses: {
            $push: {
              status: '$_id.status',
              count: '$count',
              totalQuantity: '$totalQuantity'
            }
          },
          total: { $sum: '$count' },
          totalQuantity: { $sum: '$totalQuantity' }
        }
      },
      {
        $sort: { "_id.month": 1 }
      }
    ]);
  }

  /**
   * Get monthly visitor trends
   */
  static async getMonthlyVisitorTrends(hostelId, startDate) {
    return await VisitorLog.aggregate([
      {
        $match: {
          hostelId: mongoose.Types.ObjectId(hostelId),
          inTime: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: "%Y-%m", date: "$inTime" } }
          },
          totalVisitors: { $sum: 1 },
          avgVisitDuration: {
            $avg: {
              $cond: {
                if: { $ne: ['$outTime', null] },
                then: { $subtract: ['$outTime', '$inTime'] },
                else: null
              }
            }
          }
        }
      },
      {
        $sort: { "_id.month": 1 }
      }
    ]);
  }
}

module.exports = AnalyticsService;
