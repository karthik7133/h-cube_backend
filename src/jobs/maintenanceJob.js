const cron = require('node-cron');
const { MaintenanceTask, User } = require('../models');
const NotificationService = require('../services/NotificationService');
const logger = require('../utils/logger');

class MaintenanceJob {
  constructor() {
    this.isRunning = false;
  }

  /**
   * Start all maintenance-related cron jobs
   */
  start() {
    // Run every hour to check for overdue tasks
    cron.schedule('0 * * * *', async () => {
      if (this.isRunning) return;
      
      this.isRunning = true;
      try {
        await this.checkOverdueTasks();
      } catch (error) {
        logger.error('Check overdue tasks job error:', error);
      } finally {
        this.isRunning = false;
      }
    });

    // Run daily at 8 AM to send daily task summary
    cron.schedule('0 8 * * *', async () => {
      try {
        await this.sendDailyTaskSummary();
      } catch (error) {
        logger.error('Daily task summary job error:', error);
      }
    });

    // Run every 6 hours to remind about pending tasks
    cron.schedule('0 */6 * * *', async () => {
      try {
        await this.remindPendingTasks();
      } catch (error) {
        logger.error('Remind pending tasks job error:', error);
      }
    });

    logger.info('Maintenance cron jobs started');
  }

  /**
   * Check for overdue maintenance tasks
   */
  async checkOverdueTasks() {
    try {
      const overdueTasks = await MaintenanceTask.find({
        status: 'pending',
        scheduledDate: { $lt: new Date() }
      })
      .populate('hostelId', 'name')
      .populate('staffId', 'name email')
      .populate('createdBy', 'name email');

      if (overdueTasks.length > 0) {
        logger.info(`Found ${overdueTasks.length} overdue maintenance tasks`);

        // Notify admin about overdue tasks
        const message = `${overdueTasks.length} maintenance tasks are overdue:\n\n` +
          overdueTasks.map(task => 
            `- ${task.title} (Scheduled: ${task.scheduledDate.toDateString()}, Assigned to: ${task.staffId.name})`
          ).join('\n');

        await NotificationService.sendEmail(
          'admin@hostel.com', // Dynamic based on hostel
          '⚠️ Overdue Maintenance Tasks',
          message
        );

        // Send reminders to staff
        for (const task of overdueTasks) {
          await NotificationService.sendEmail(
            task.staffId.email,
            'Overdue Maintenance Task Reminder',
            `Your maintenance task "${task.title}" was scheduled for ${task.scheduledDate.toDateString()} but is still pending. Please complete it as soon as possible.`
          );

          await NotificationService.sendInAppNotification(
            task.staffId._id,
            'maintenance',
            'Overdue Task',
            `Task "${task.title}" is overdue`,
            { taskId: task._id }
          );
        }
      }
    } catch (error) {
      logger.error('Check overdue tasks error:', error);
      throw error;
    }
  }

  /**
   * Send daily task summary to admin
   */
  async sendDailyTaskSummary() {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const [pendingTasks, todayTasks, completedToday] = await Promise.all([
        MaintenanceTask.countDocuments({ status: 'pending' }),
        MaintenanceTask.countDocuments({
          scheduledDate: { $gte: today, $lt: tomorrow }
        }),
        MaintenanceTask.countDocuments({
          status: 'completed',
          completedAt: { $gte: today, $lt: tomorrow }
        })
      ]);

      const message = `
        Daily Maintenance Summary - ${new Date().toDateString()}:
        
        📊 Overview:
        - Pending Tasks: ${pendingTasks}
        - Tasks Scheduled for Today: ${todayTasks}
        - Tasks Completed Today: ${completedToday}
        
        ${todayTasks > 0 ? `📋 ${todayTasks} tasks scheduled for today. Please ensure they are completed on time.` : '✅ No tasks scheduled for today.'}
        ${completedToday > 0 ? `🎉 Great job completing ${completedToday} tasks today!` : ''}
      `;

      await NotificationService.sendEmail(
        'admin@hostel.com', // Dynamic based on hostel
        `Daily Maintenance Summary - ${new Date().toDateString()}`,
        message
      );

      logger.info('Daily maintenance summary sent');
    } catch (error) {
      logger.error('Send daily task summary error:', error);
      throw error;
    }
  }

  /**
   * Remind staff about pending tasks
   */
  async remindPendingTasks() {
    try {
      const pendingTasks = await MaintenanceTask.find({
        status: 'pending',
        scheduledDate: { 
          $gte: new Date(),
          $lte: new Date(Date.now() + 24 * 60 * 60 * 1000) // Next 24 hours
        }
      })
      .populate('staffId', 'name email')
      .populate('hostelId', 'name');

      // Group tasks by staff
      const tasksByStaff = {};
      pendingTasks.forEach(task => {
        if (!tasksByStaff[task.staffId._id]) {
          tasksByStaff[task.staffId._id] = {
            staff: task.staffId,
            tasks: []
          };
        }
        tasksByStaff[task.staffId._id].tasks.push(task);
      });

      // Send reminders to each staff member
      for (const staffId of Object.keys(tasksByStaff)) {
        const { staff, tasks } = tasksByStaff[staffId];
        
        const message = `You have ${tasks.length} maintenance task(s) scheduled in the next 24 hours:\n\n` +
          tasks.map(task => 
            `- ${task.title} (${task.category}) - Scheduled: ${task.scheduledDate.toLocaleString()}`
          ).join('\n');

        await NotificationService.sendEmail(
          staff.email,
          'Upcoming Maintenance Tasks Reminder',
          message
        );

        await NotificationService.sendInAppNotification(
          staff._id,
          'maintenance',
          'Upcoming Tasks',
          `You have ${tasks.length} tasks scheduled`,
          { taskCount: tasks.length }
        );
      }

      if (pendingTasks.length > 0) {
        logger.info(`Sent reminders for ${pendingTasks.length} pending tasks`);
      }
    } catch (error) {
      logger.error('Remind pending tasks error:', error);
      throw error;
    }
  }

  /**
   * Stop all cron jobs
   */
  stop() {
    cron.getTasks().forEach(task => task.stop());
    logger.info('Maintenance cron jobs stopped');
  }
}

module.exports = MaintenanceJob;
