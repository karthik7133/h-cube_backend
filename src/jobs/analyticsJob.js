const cron = require('node-cron');
const AnalyticsService = require('../services/AnalyticsService');
const NotificationService = require('../services/NotificationService');
const { Hostel } = require('../models');
const logger = require('../utils/logger');

class AnalyticsJob {
  constructor() {
    this.isRunning = false;
  }

  /**
   * Start all analytics-related cron jobs
   */
  start() {
    // Run daily at 7 AM to send daily analytics report
    cron.schedule('0 7 * * *', async () => {
      if (this.isRunning) return;
      
      this.isRunning = true;
      try {
        await this.sendDailyAnalyticsReport();
      } catch (error) {
        logger.error('Daily analytics report job error:', error);
      } finally {
        this.isRunning = false;
      }
    });

    // Run weekly on Monday at 8 AM to send weekly analytics report
    cron.schedule('0 8 * * 1', async () => {
      try {
        await this.sendWeeklyAnalyticsReport();
      } catch (error) {
        logger.error('Weekly analytics report job error:', error);
      }
    });

    // Run monthly on 1st at 9 AM to send monthly analytics report
    cron.schedule('0 9 1 * *', async () => {
      try {
        await this.sendMonthlyAnalyticsReport();
      } catch (error) {
        logger.error('Monthly analytics report job error:', error);
      }
    });

    logger.info('Analytics cron jobs started');
  }

  /**
   * Send daily analytics report
   */
  async sendDailyAnalyticsReport() {
    try {
      const hostels = await Hostel.find({ isActive: true });
      
      for (const hostel of hostels) {
        const stats = await AnalyticsService.getDashboardStats(hostel._id);
        
        const message = `
          📊 Daily Analytics Report - ${hostel.name} (${new Date().toDateString()})
          
          👥 Users:
          - Total: ${stats.users.total}
          - New this month: ${stats.users.newThisMonth}
          - Students: ${stats.users.byRole.student || 0}
          - Staff: ${stats.users.byRole.staff || 0}
          
          🛠️ Maintenance:
          - Total tasks: ${stats.maintenance.total}
          - Overdue: ${stats.maintenance.overdue}
          - Pending: ${stats.maintenance.breakdown?.find(b => b._id === 'pending')?.total || 0}
          
          📝 Complaints:
          - Total: ${stats.complaints.total}
          - Pending: ${stats.complaints.pending}
          - Resolved: ${stats.complaints.breakdown?.find(b => b._id === 'resolved')?.total || 0}
          
          🏖️ Leaves:
          - Total requests: ${stats.leaves.total}
          - Pending: ${stats.leaves.pending}
          - Currently on leave: ${stats.leaves.currentlyOnLeave}
          
          🍽️ Food Management:
          - Items added: ${stats.food.food?.reduce((sum, cat) => sum + cat.total, 0) || 0}
          - Items claimed: ${stats.food.claims?.reduce((sum, claim) => sum + claim.count, 0) || 0}
          - Waste reduction: ${stats.food.wasteReductionRate?.toFixed(1) || 0}%
          
          📋 Feedback:
          - Total feedbacks: ${stats.feedback.total}
          - Average rating: ${stats.feedback.overallRating?.toFixed(1) || 0}/5
          
          🚪 Visitors:
          - Total: ${stats.visitors.total}
          - Currently active: ${stats.visitors.active}
          
          📈 Performance:
          ${this.generatePerformanceInsights(stats)}
        `;

        await NotificationService.sendEmail(
          'admin@hostel.com', // Dynamic based on hostel warden email
          `Daily Analytics - ${hostel.name}`,
          message
        );
      }

      logger.info('Daily analytics reports sent');
    } catch (error) {
      logger.error('Send daily analytics report error:', error);
      throw error;
    }
  }

  /**
   * Send weekly analytics report
   */
  async sendWeeklyAnalyticsReport() {
    try {
      const hostels = await Hostel.find({ isActive: true });
      
      for (const hostel of hostels) {
        const trends = await AnalyticsService.getMonthlyTrends(hostel._id, 1); // Last month trends
        
        const message = `
          📈 Weekly Analytics Report - ${hostel.name} (${new Date().toDateString()})
          
          📊 Weekly Trends:
          
          🛠️ Maintenance:
          ${this.formatTrendData(trends.maintenance, 'Tasks')}
          
          📝 Complaints:
          ${this.formatTrendData(trends.complaints, 'Complaints')}
          
          🏖️ Leaves:
          ${this.formatTrendData(trends.leaves, 'Leave Requests')}
          
          🍽️ Food Management:
          ${this.formatTrendData(trends.food, 'Food Items')}
          
          🚪 Visitors:
          ${this.formatTrendData(trends.visitors, 'Visitors')}
          
          📋 Feedback Ratings:
          ${this.formatFeedbackTrends(trends.feedback)}
          
          💡 Key Insights:
          ${this.generateWeeklyInsights(trends)}
        `;

        await NotificationService.sendEmail(
          'admin@hostel.com', // Dynamic based on hostel warden email
          `Weekly Analytics - ${hostel.name}`,
          message
        );
      }

      logger.info('Weekly analytics reports sent');
    } catch (error) {
      logger.error('Send weekly analytics report error:', error);
      throw error;
    }
  }

  /**
   * Send monthly analytics report
   */
  async sendMonthlyAnalyticsReport() {
    try {
      const hostels = await Hostel.find({ isActive: true });
      
      for (const hostel of hostels) {
        const trends = await AnalyticsService.getMonthlyTrends(hostel._id, 6); // Last 6 months
        const stats = await AnalyticsService.getDashboardStats(hostel._id);
        
        const message = `
          📊 Monthly Analytics Report - ${hostel.name} (${new Date().toDateString()})
          
          📈 6-Month Performance Overview:
          
          🛠️ Maintenance Performance:
          ${this.analyzeMaintenancePerformance(trends.maintenance)}
          
          📝 Complaint Resolution:
          ${this.analyzeComplaintPerformance(trends.complaints)}
          
          🍽️ Food Waste Reduction:
          ${this.analyzeFoodWasteReduction(trends.food)}
          
          👥 User Engagement:
          ${this.analyzeUserEngagement(trends.leaves, trends.visitors, trends.feedback)}
          
          🎯 Key Metrics:
          - Current Occupancy Rate: ${this.calculateOccupancyRate(hostel._id)}%
          - Average Complaint Resolution Time: ${this.calculateAvgResolutionTime(stats)} hours
          - Food Waste Reduction Rate: ${stats.food.wasteReductionRate?.toFixed(1) || 0}%
          - Average Mess Rating: ${stats.feedback.overallRating?.toFixed(1) || 0}/5
          
          🏆 Recommendations:
          ${this.generateRecommendations(stats, trends)}
        `;

        await NotificationService.sendEmail(
          'admin@hostel.com', // Dynamic based on hostel warden email
          `Monthly Analytics - ${hostel.name}`,
          message
        );
      }

      logger.info('Monthly analytics reports sent');
    } catch (error) {
      logger.error('Send monthly analytics report error:', error);
      throw error;
    }
  }

  /**
   * Generate performance insights
   */
  generatePerformanceInsights(stats) {
    const insights = [];
    
    // Complaint insights
    if (stats.complaints.pending > 5) {
      insights.push('⚠️ High number of pending complaints. Consider assigning more staff.');
    }
    
    // Maintenance insights
    if (stats.maintenance.overdue > 3) {
      insights.push('⚠️ Multiple overdue maintenance tasks. Review scheduling.');
    }
    
    // Food waste insights
    if (stats.food.wasteReductionRate < 50) {
      insights.push('💡 Food waste reduction rate is low. Improve notification timing.');
    }
    
    // Feedback insights
    if (stats.feedback.overallRating < 3.5) {
      insights.push('📉 Mess feedback rating is below average. Review food quality.');
    }
    
    return insights.length > 0 ? insights.join('\n') : '✅ All metrics are within acceptable ranges.';
  }

  /**
   * Format trend data for reports
   */
  formatTrendData(trends, label) {
    if (!trends || trends.length === 0) return `No ${label.toLowerCase()} data available`;
    
    return trends.slice(-4).map(trend => {
      const total = trend.total || 0;
      const statuses = trend.statuses || trend.breakdown || [];
      const completed = statuses.find(s => s.status === 'completed')?.count || 0;
      const pending = statuses.find(s => s.status === 'pending')?.count || 0;
      
      return `- Week ${trend._id?.split('-')[1] || 'N/A'}: ${total} total (${completed} completed, ${pending} pending)`;
    }).join('\n');
  }

  /**
   * Format feedback trends
   */
  formatFeedbackTrends(trends) {
    if (!trends || trends.length === 0) return 'No feedback data available';
    
    return trends.slice(-4).map(trend => 
      `- Week ${trend._id?.split('-')[1] || 'N/A'}: ${trend.totalFeedbacks || 0} feedbacks, ${trend.avgOverallRating?.toFixed(1) || 0}/5 avg rating`
    ).join('\n');
  }

  /**
   * Generate weekly insights
   */
  generateWeeklyInsights(trends) {
    const insights = [];
    
    // Analyze complaint trends
    if (trends.complaints && trends.complaints.length > 1) {
      const recent = trends.complaints[trends.complaints.length - 1];
      const previous = trends.complaints[trends.complaints.length - 2];
      
      if (recent.total > previous.total) {
        insights.push('📈 Complaints increased this week. Investigate root causes.');
      } else if (recent.total < previous.total) {
        insights.push('📉 Complaints decreased this week. Good improvement!');
      }
    }
    
    return insights.length > 0 ? insights.join('\n') : '📊 Stable performance across all metrics.';
  }

  /**
   * Analyze maintenance performance
   */
  analyzeMaintenancePerformance(trends) {
    if (!trends || trends.length === 0) return 'No maintenance data available';
    
    const recentMonth = trends[trends.length - 1];
    const completionRate = recentMonth?.statuses?.find(s => s.status === 'completed')?.count || 0;
    const total = recentMonth?.total || 0;
    const rate = total > 0 ? (completionRate / total * 100).toFixed(1) : 0;
    
    return `- Completion Rate: ${rate}%\n- Total Tasks: ${total}\n- Completed: ${completionRate}`;
  }

  /**
   * Analyze complaint performance
   */
  analyzeComplaintPerformance(trends) {
    if (!trends || trends.length === 0) return 'No complaint data available';
    
    const recentMonth = trends[trends.length - 1];
    const resolved = recentMonth?.statuses?.find(s => s.status === 'resolved')?.count || 0;
    const pending = recentMonth?.statuses?.find(s => s.status === 'pending')?.count || 0;
    const total = recentMonth?.total || 0;
    
    return `- Resolution Rate: ${total > 0 ? (resolved / total * 100).toFixed(1) : 0}%\n- Resolved: ${resolved}\n- Pending: ${pending}`;
  }

  /**
   * Analyze food waste reduction
   */
  analyzeFoodWasteReduction(trends) {
    if (!trends || trends.length === 0) return 'No food data available';
    
    const recentMonth = trends[trends.length - 1];
    const claimed = recentMonth?.statuses?.find(s => s.status === 'claimed')?.totalQuantity || 0;
    const total = recentMonth?.totalQuantity || 0;
    const reductionRate = total > 0 ? (claimed / total * 100).toFixed(1) : 0;
    
    return `- Waste Reduction Rate: ${reductionRate}%\n- Total Quantity: ${total}\n- Claimed: ${claimed}`;
  }

  /**
   * Analyze user engagement
   */
  analyzeUserEngagement(leavesTrends, visitorsTrends, feedbackTrends) {
    const insights = [];
    
    if (leavesTrends && leavesTrends.length > 0) {
      const recentLeaves = leavesTrends[leavesTrends.length - 1];
      insights.push(`- Leave Requests: ${recentLeaves.total || 0}`);
    }
    
    if (visitorsTrends && visitorsTrends.length > 0) {
      const recentVisitors = visitorsTrends[visitorsTrends.length - 1];
      insights.push(`- Visitors: ${recentVisitors.total || 0}`);
    }
    
    if (feedbackTrends && feedbackTrends.length > 0) {
      const recentFeedback = feedbackTrends[feedbackTrends.length - 1];
      insights.push(`- Feedbacks: ${recentFeedback.totalFeedbacks || 0}`);
    }
    
    return insights.join('\n');
  }

  /**
   * Calculate occupancy rate
   */
  async calculateOccupancyRate(hostelId) {
    try {
      const hostel = await Hostel.findById(hostelId);
      return hostel ? hostel.occupancyPercentage.toFixed(1) : 0;
    } catch (error) {
      logger.error('Calculate occupancy rate error:', error);
      return 0;
    }
  }

  /**
   * Calculate average resolution time
   */
  calculateAvgResolutionTime(stats) {
    try {
      const resolvedComplaints = stats.complaints.breakdown?.find(b => b._id === 'resolved');
      if (!resolvedComplaints || !resolvedComplaints.categories) return 0;
      
      const avgTimes = resolvedComplaints.categories
        .filter(cat => cat.avgResolutionTime)
        .map(cat => cat.avgResolutionTime);
      
      if (avgTimes.length === 0) return 0;
      
      const avgMs = avgTimes.reduce((sum, time) => sum + time, 0) / avgTimes.length;
      return (avgMs / (1000 * 60 * 60)).toFixed(1); // Convert to hours
    } catch (error) {
      logger.error('Calculate avg resolution time error:', error);
      return 0;
    }
  }

  /**
   * Generate recommendations
   */
  generateRecommendations(stats, trends) {
    const recommendations = [];
    
    if (stats.complaints.pending > 10) {
      recommendations.push('🎯 Consider hiring more maintenance staff to handle complaint volume.');
    }
    
    if (stats.food.wasteReductionRate < 60) {
      recommendations.push('🎯 Improve food waste reduction by better portion control and timing.');
    }
    
    if (stats.feedback.overallRating < 4.0) {
      recommendations.push('🎯 Conduct mess satisfaction survey to identify improvement areas.');
    }
    
    if (stats.leaves.pending > 5) {
      recommendations.push('🎯 Streamline leave approval process for faster turnaround.');
    }
    
    return recommendations.length > 0 ? recommendations.join('\n') : '✅ Current performance is optimal.';
  }

  /**
   * Stop all cron jobs
   */
  stop() {
    cron.getTasks().forEach(task => task.stop());
    logger.info('Analytics cron jobs stopped');
  }
}

module.exports = AnalyticsJob;
