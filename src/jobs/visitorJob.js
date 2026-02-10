const cron = require('node-cron');
const { VisitorLog, User } = require('../models');
const NotificationService = require('../services/NotificationService');
const logger = require('../utils/logger');

class VisitorJob {
  constructor() {
    this.isRunning = false;
  }

  /**
   * Start all visitor-related cron jobs
   */
  start() {
    // Run every 30 minutes to check for overstaying visitors
    cron.schedule('*/30 * * * *', async () => {
      if (this.isRunning) return;
      
      this.isRunning = true;
      try {
        await this.checkOverstayingVisitors();
      } catch (error) {
        logger.error('Check overstaying visitors job error:', error);
      } finally {
        this.isRunning = false;
      }
    });

    // Run daily at 9 PM to send visitor summary
    cron.schedule('0 21 * * *', async () => {
      try {
        await this.sendDailyVisitorSummary();
      } catch (error) {
        logger.error('Daily visitor summary job error:', error);
      }
    });

    // Run every hour to remind about expected checkout times
    cron.schedule('0 * * * *', async () => {
      try {
        await this.remindCheckoutTimes();
      } catch (error) {
        logger.error('Remind checkout times job error:', error);
      }
    });

    logger.info('Visitor cron jobs started');
  }

  /**
   * Check for overstaying visitors
   */
  async checkOverstayingVisitors() {
    try {
      const overstayingVisitors = await VisitorLog.getOverstayingVisitors();

      if (overstayingVisitors.length > 0) {
        logger.info(`Found ${overstayingVisitors.length} overstaying visitors`);

        // Mark them as overstaying
        for (const visitor of overstayingVisitors) {
          await visitor.markOverstay();
        }

        // Notify admin about overstaying visitors
        const message = `${overstayingVisitors.length} visitors are overstaying:\n\n` +
          overstayingVisitors.map(visitor => 
            `- ${visitor.visitorName} (Visiting: ${visitor.studentId.name}, Expected out: ${visitor.expectedOutTime.toLocaleString()})`
          ).join('\n');

        await NotificationService.sendEmail(
          'admin@hostel.com', // Dynamic based on hostel
          '⚠️ Overstaying Visitors Alert',
          message
        );

        // Send SMS to students about their overstaying visitors
        for (const visitor of overstayingVisitors) {
          await NotificationService.sendSMS(
            visitor.studentId.phone,
            `Your visitor ${visitor.visitorName} was expected to leave at ${visitor.expectedOutTime.toLocaleTimeString()} but has not checked out yet.`
          );

          await NotificationService.sendInAppNotification(
            visitor.studentId._id,
            'visitor',
            'Visitor Overstay Alert',
            `Your visitor ${visitor.visitorName} is overstaying`,
            { visitorId: visitor._id }
          );
        }
      }
    } catch (error) {
      logger.error('Check overstaying visitors error:', error);
      throw error;
    }
  }

  /**
   * Send daily visitor summary to admin
   */
  async sendDailyVisitorSummary() {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const [totalVisitors, activeVisitors, overstayingVisitors] = await Promise.all([
        VisitorLog.countDocuments({
          inTime: { $gte: today, $lt: tomorrow }
        }),
        VisitorLog.countDocuments({
          status: 'active',
          inTime: { $gte: today, $lt: tomorrow }
        }),
        VisitorLog.countDocuments({
          status: 'overstay',
          inTime: { $gte: today, $lt: tomorrow }
        })
      ]);

      // Get visitor breakdown by relationship
      const visitorBreakdown = await VisitorLog.aggregate([
        {
          $match: {
            inTime: { $gte: today, $lt: tomorrow }
          }
        },
        {
          $group: {
            _id: '$relationship',
            count: { $sum: 1 }
          }
        }
      ]);

      const breakdownText = visitorBreakdown.map(item => 
        `- ${item._id}: ${item.count}`
      ).join('\n');

      const message = `
        Daily Visitor Summary - ${new Date().toDateString()}:
        
        📊 Overview:
        - Total Visitors: ${totalVisitors}
        - Currently Active: ${activeVisitors}
        - Overstaying: ${overstayingVisitors}
        
        👥 Visitor Types:
        ${breakdownText}
        
        ${overstayingVisitors > 0 ? `⚠️ ${overstayingVisitors} visitors overstayed today. Please ensure proper checkout procedures.` : '✅ All visitors checked out properly today.'}
      `;

      await NotificationService.sendEmail(
        'admin@hostel.com', // Dynamic based on hostel
        `Daily Visitor Summary - ${new Date().toDateString()}`,
        message
      );

      logger.info('Daily visitor summary sent');
    } catch (error) {
      logger.error('Send daily visitor summary error:', error);
      throw error;
    }
  }

  /**
   * Remind about expected checkout times
   */
  async remindCheckoutTimes() {
    try {
      const oneHourFromNow = new Date(Date.now() + 60 * 60 * 1000);
      const twoHoursFromNow = new Date(Date.now() + 2 * 60 * 60 * 1000);

      // Find visitors expected to check out in the next 1-2 hours
      const visitorsToRemind = await VisitorLog.find({
        status: 'active',
        expectedOutTime: { 
          $gte: oneHourFromNow,
          $lte: twoHoursFromNow
        }
      })
      .populate('studentId', 'name phone email');

      // Group visitors by student
      const visitorsByStudent = {};
      visitorsToRemind.forEach(visitor => {
        if (!visitorsByStudent[visitor.studentId._id]) {
          visitorsByStudent[visitor.studentId._id] = {
            student: visitor.studentId,
            visitors: []
          };
        }
        visitorsByStudent[visitor.studentId._id].visitors.push(visitor);
      });

      // Send reminders to each student
      for (const studentId of Object.keys(visitorsByStudent)) {
        const { student, visitors } = visitorsByStudent[studentId];
        
        const message = `Reminder: Your visitor(s) checkout time is approaching:\n\n` +
          visitors.map(visitor => 
            `- ${visitor.visitorName} - Expected checkout: ${visitor.expectedOutTime.toLocaleTimeString()}`
          ).join('\n');

        await NotificationService.sendSMS(
          student.phone,
          `Visitor checkout reminder: ${visitors.length} visitor(s) expected to leave soon`
        );

        await NotificationService.sendInAppNotification(
          student._id,
          'visitor',
          'Checkout Reminder',
          `Your visitor(s) checkout time is approaching`,
          { visitorCount: visitors.length }
        );
      }

      if (visitorsToRemind.length > 0) {
        logger.info(`Sent checkout reminders for ${visitorsToRemind.length} visitors`);
      }
    } catch (error) {
      logger.error('Remind checkout times error:', error);
      throw error;
    }
  }

  /**
   * Stop all cron jobs
   */
  stop() {
    cron.getTasks().forEach(task => task.stop());
    logger.info('Visitor cron jobs stopped');
  }
}

module.exports = VisitorJob;
