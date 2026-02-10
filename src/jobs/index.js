const FoodExpiryJob = require('./foodExpiryJob');
const MaintenanceJob = require('./maintenanceJob');
const VisitorJob = require('./visitorJob');
const AnalyticsJob = require('./analyticsJob');
const logger = require('../utils/logger');

class JobScheduler {
  constructor() {
    this.foodJob = new FoodExpiryJob();
    this.maintenanceJob = new MaintenanceJob();
    this.visitorJob = new VisitorJob();
    this.analyticsJob = new AnalyticsJob();
    this.isRunning = false;
  }

  /**
   * Start all cron jobs
   */
  start() {
    if (this.isRunning) {
      logger.warn('Job scheduler is already running');
      return;
    }

    try {
      this.foodJob.start();
      this.maintenanceJob.start();
      this.visitorJob.start();
      this.analyticsJob.start();
      
      this.isRunning = true;
      logger.info('All cron jobs started successfully');
    } catch (error) {
      logger.error('Failed to start cron jobs:', error);
      throw error;
    }
  }

  /**
   * Stop all cron jobs
   */
  stop() {
    if (!this.isRunning) {
      logger.warn('Job scheduler is not running');
      return;
    }

    try {
      this.foodJob.stop();
      this.maintenanceJob.stop();
      this.visitorJob.stop();
      this.analyticsJob.stop();
      
      this.isRunning = false;
      logger.info('All cron jobs stopped successfully');
    } catch (error) {
      logger.error('Failed to stop cron jobs:', error);
      throw error;
    }
  }

  /**
   * Get status of all jobs
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      jobs: {
        foodExpiry: true, // These are always true if scheduler is running
        maintenance: true,
        visitor: true,
        analytics: true
      }
    };
  }

  /**
   * Restart all jobs
   */
  restart() {
    this.stop();
    setTimeout(() => {
      this.start();
    }, 1000);
  }
}

module.exports = new JobScheduler();
