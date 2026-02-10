const cron = require('node-cron');
const FoodService = require('../services/FoodService');
const NotificationService = require('../services/NotificationService');
const logger = require('../utils/logger');

class FoodExpiryJob {
  constructor() {
    this.isRunning = false;
  }

  /**
   * Start all food-related cron jobs
   */
  start() {
    // Run every minute to check for expired food
    cron.schedule('* * * * *', async () => {
      if (this.isRunning) return;
      
      this.isRunning = true;
      try {
        await this.processFoodExpiry();
      } catch (error) {
        logger.error('Food expiry job error:', error);
      } finally {
        this.isRunning = false;
      }
    });

    // Run every 30 minutes to notify about expiring food
    cron.schedule('*/30 * * * *', async () => {
      try {
        await this.notifyExpiringSoon();
      } catch (error) {
        logger.error('Notify expiring soon job error:', error);
      }
    });

    // Run every hour to process unclaimed pickups
    cron.schedule('0 * * * *', async () => {
      try {
        await this.processUnclaimedPickups();
      } catch (error) {
        logger.error('Process unclaimed pickups job error:', error);
      }
    });

    // Run daily at 6 AM to send food waste report
    cron.schedule('0 6 * * *', async () => {
      try {
        await this.sendDailyFoodReport();
      } catch (error) {
        logger.error('Daily food report job error:', error);
      }
    });

    logger.info('Food expiry cron jobs started');
  }

  /**
   * Process expired food items
   */
  async processFoodExpiry() {
    try {
      const expiredCount = await FoodService.processFoodExpiry();
      
      if (expiredCount > 0) {
        logger.info(`Processed ${expiredCount} expired food items`);
        
        // Notify admin about expired food
        await NotificationService.sendEmail(
          'admin@hostel.com', // Dynamic based on hostel
          'Food Items Expired',
          `${expiredCount} food items have expired and are no longer available for claim.`
        );
      }
    } catch (error) {
      logger.error('Process food expiry error:', error);
      throw error;
    }
  }

  /**
   * Notify about food expiring soon
   */
  async notifyExpiringSoon() {
    try {
      const expiringSoonCount = await FoodService.notifyExpiringSoon();
      
      if (expiringSoonCount > 0) {
        logger.info(`Sent notifications for ${expiringSoonCount} expiring food items`);
      }
    } catch (error) {
      logger.error('Notify expiring soon error:', error);
      throw error;
    }
  }

  /**
   * Process unclaimed pickups
   */
  async processUnclaimedPickups() {
    try {
      const unclaimedCount = await FoodService.processUnclaimedPickups();
      
      if (unclaimedCount > 0) {
        logger.info(`Processed ${unclaimedCount} unclaimed pickups`);
        
        // Notify admin about unclaimed pickups
        await NotificationService.sendEmail(
          'admin@hostel.com', // Dynamic based on hostel
          'Unclaimed Food Pickups',
          `${unclaimedCount} food pickups were marked as no-show.`
        );
      }
    } catch (error) {
      logger.error('Process unclaimed pickups error:', error);
      throw error;
    }
  }

  /**
   * Send daily food waste report
   */
  async sendDailyFoodReport() {
    try {
      // Get yesterday's date range
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Get food statistics for yesterday
      const { ExcessFood, FoodClaim } = require('../models');
      
      const [addedFood, claimedFood, expiredFood] = await Promise.all([
        ExcessFood.countDocuments({
          createdAt: { $gte: yesterday, $lt: today }
        }),
        FoodClaim.countDocuments({
          claimTime: { $gte: yesterday, $lt: today }
        }),
        ExcessFood.countDocuments({
          status: 'expired',
          expiryTime: { $gte: yesterday, $lt: today }
        })
      ]);

      const message = `
        Daily Food Waste Report - ${yesterday.toDateString()}:
        
        - Food Items Added: ${addedFood}
        - Food Items Claimed: ${claimedFood}
        - Food Items Expired: ${expiredFood}
        - Waste Reduction Rate: ${addedFood > 0 ? ((claimedFood / addedFood) * 100).toFixed(1) : 0}%
        
        ${expiredFood > 0 ? '⚠️ Some food items expired yesterday. Consider reducing quantities or improving notification timing.' : '✅ Good job reducing food waste!'}
      `;

      await NotificationService.sendEmail(
        'admin@hostel.com', // Dynamic based on hostel
        `Daily Food Waste Report - ${yesterday.toDateString()}`,
        message
      );

      logger.info('Daily food waste report sent');
    } catch (error) {
      logger.error('Send daily food report error:', error);
      throw error;
    }
  }

  /**
   * Stop all cron jobs
   */
  stop() {
    cron.getTasks().forEach(task => task.stop());
    logger.info('Food expiry cron jobs stopped');
  }
}

module.exports = FoodExpiryJob;
