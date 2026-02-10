// Export all models for easy importing
const User = require('./User');
const Hostel = require('./Hostel');
const Complaint = require('./Complaint');
const MaintenanceTask = require('./MaintenanceTask');
const LeaveRequest = require('./LeaveRequest');
const MessFeedback = require('./MessFeedback');
const ExcessFood = require('./ExcessFood');
const FoodClaim = require('./FoodClaim');
const VisitorLog = require('./VisitorLog');
const Notification = require('./Notification');

module.exports = {
  User,
  Hostel,
  Complaint,
  MaintenanceTask,
  LeaveRequest,
  MessFeedback,
  ExcessFood,
  FoodClaim,
  VisitorLog,
  Notification,
};
