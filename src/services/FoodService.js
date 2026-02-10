const { ExcessFood, FoodClaim, User } = require('../models');
const logger = require('../utils/logger');

class FoodService {
  /**
   * Process food expiry - mark expired foods and notify claimers
   */
  static async processFoodExpiry() {
    try {
      const expiredFoods = await ExcessFood.find({
        status: 'available',
        expiryTime: { $lte: new Date() }
      });

      for (const food of expiredFoods) {
        await food.expire();
        logger.info(`Food expired: ${food._id}`);
      }

      return expiredFoods.length;
    } catch (error) {
      logger.error('Process food expiry error:', error);
      throw error;
    }
  }

  /**
   * Get expiring soon foods (within 2 hours)
   */
  static async getExpiringSoonFoods(hostelId = null) {
    try {
      return await ExcessFood.getExpiringSoon(hostelId);
    } catch (error) {
      logger.error('Get expiring soon foods error:', error);
      throw error;
    }
  }

  /**
   * Claim food with validation and notifications
   */
  static async claimFood(foodId, userId, claimedQuantity = null) {
    try {
      const food = await ExcessFood.findById(foodId);
      if (!food) {
        throw new Error('Food not found');
      }

      if (food.status !== 'available') {
        throw new Error('Food is no longer available');
      }

      if (new Date() > food.expiryTime) {
        await food.expire();
        throw new Error('Food has expired');
      }

      // Check for existing claim
      const existingClaim = await FoodClaim.findOne({
        foodId,
        claimedBy: userId,
      });

      if (existingClaim) {
        throw new Error('You have already claimed this food');
      }

      const user = await User.findById(userId);
      let claimType = 'student';
      if (user.role === 'ngo') claimType = 'ngo';
      else if (user.role === 'staff') claimType = 'staff';

      // Create claim
      const foodClaim = new FoodClaim({
        foodId,
        claimedBy: userId,
        claimType,
        claimedQuantity: claimedQuantity || food.quantity,
      });

      await foodClaim.save();

      // Update food status
      await food.claim(userId, claimType, claimedQuantity);

      // Send notification (you can integrate with your notification service)
      await this.notifyFoodClaimed(food, user);

      return foodClaim;
    } catch (error) {
      logger.error('Claim food error:', error);
      throw error;
    }
  }

  /**
   * Get food statistics for dashboard
   */
  static async getFoodStatistics(hostelId, timeRange = '7d') {
    try {
      const startDate = new Date();
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 1;
      startDate.setDate(startDate.getDate() - days);

      const stats = await ExcessFood.aggregate([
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

      // Get claim statistics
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
        foodStats: stats,
        claimStats,
        timeRange: days
      };
    } catch (error) {
      logger.error('Get food statistics error:', error);
      throw error;
    }
  }

  /**
   * Get food waste reduction metrics
   */
  static async getWasteReductionMetrics(hostelId) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 30); // Last 30 days

      const metrics = await ExcessFood.aggregate([
        {
          $match: {
            hostelId: mongoose.Types.ObjectId(hostelId),
            createdAt: { $gte: startDate }
          }
        },
        {
          $lookup: {
            from: 'foodclaims',
            localField: '_id',
            foreignField: 'foodId',
            as: 'claims'
          }
        },
        {
          $project: {
            mealType: 1,
            quantity: 1,
            status: 1,
            claimedQuantity: {
              $sum: '$claims.claimedQuantity'
            },
            isClaimed: {
              $gt: [{ $size: '$claims' }, 0]
            }
          }
        },
        {
          $group: {
            _id: {
              mealType: '$mealType',
              isClaimed: '$isClaimed'
            },
            totalQuantity: { $sum: '$quantity' },
            claimedQuantity: { $sum: '$claimedQuantity' },
            count: { $sum: 1 }
          }
        },
        {
          $group: {
            _id: '$_id.mealType',
            totalQuantity: { $sum: '$totalQuantity' },
            claimedQuantity: { $sum: '$claimedQuantity' },
            wasteReductionRate: {
              $multiply: [
                {
                  $divide: [
                    { $sum: '$claimedQuantity' },
                    { $sum: '$totalQuantity' }
                  ]
                },
                100
              ]
            },
            breakdown: {
              $push: {
                isClaimed: '$_id.isClaimed',
                totalQuantity: '$totalQuantity',
                claimedQuantity: '$claimedQuantity',
                count: '$count'
              }
            }
          }
        }
      ]);

      return metrics;
    } catch (error) {
      logger.error('Get waste reduction metrics error:', error);
      throw error;
    }
  }

  /**
   * Notify when food is claimed
   */
  static async notifyFoodClaimed(food, user) {
    try {
      // This is where you would integrate with your notification service
      // For now, we'll just log it
      logger.info(`Food claimed notification: ${food._id} by ${user.email}`);
      
      // You could send:
      // - Email notifications
      // - Push notifications
      // - SMS notifications
      // - WebSocket real-time updates
      
      return true;
    } catch (error) {
      logger.error('Notify food claimed error:', error);
      return false;
    }
  }

  /**
   * Notify when food is expiring soon
   */
  static async notifyExpiringSoon() {
    try {
      const expiringSoon = await this.getExpiringSoonFoods();
      
      for (const food of expiringSoon) {
        logger.info(`Food expiring soon notification: ${food._id}`);
        
        // Send notifications to eligible users
        // NGOs, students, staff based on preferences
      }
      
      return expiringSoon.length;
    } catch (error) {
      logger.error('Notify expiring soon error:', error);
      throw error;
    }
  }

  /**
   * Auto-cancel unclaimed pickups
   */
  static async processUnclaimedPickups() {
    try {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      
      const unclaimedPickups = await FoodClaim.find({
        status: 'claimed',
        pickupTime: { $lte: twoHoursAgo }
      });

      for (const claim of unclaimedPickups) {
        await claim.markAsNoShow();
        logger.info(`Unclaimed pickup marked as no-show: ${claim._id}`);
      }

      return unclaimedPickups.length;
    } catch (error) {
      logger.error('Process unclaimed pickups error:', error);
      throw error;
    }
  }
}

module.exports = FoodService;
