const mongoose = require('mongoose');

const leaveRequestSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  hostelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: true,
  },
  fromDate: {
    type: Date,
    required: true,
  },
  toDate: {
    type: Date,
    required: true,
  },
  reason: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  leaveType: {
    type: String,
    enum: ['home', 'medical', 'personal', 'emergency'],
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending',
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  approvedAt: {
    type: Date,
  },
  rejectionReason: {
    type: String,
    maxlength: 200,
  },
  actualReturnDate: {
    type: Date,
  },
  emergencyContact: {
    name: String,
    phone: String,
    relation: String,
  },
  documents: [{
    url: String,
    publicId: String,
    type: String, // medical, travel, etc.
  }],
}, {
  timestamps: true,
});

// Indexes
leaveRequestSchema.index({ studentId: 1 });
leaveRequestSchema.index({ hostelId: 1 });
leaveRequestSchema.index({ status: 1 });
leaveRequestSchema.index({ fromDate: 1 });
leaveRequestSchema.index({ toDate: 1 });

// Virtual for leave duration in days
leaveRequestSchema.virtual('durationInDays').get(function() {
  const diffTime = Math.abs(this.toDate - this.fromDate);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
});

// Virtual for current leave status
leaveRequestSchema.virtual('isActive').get(function() {
  const now = new Date();
  return this.status === 'approved' && 
         now >= this.fromDate && 
         now <= this.toDate;
});

// Method to approve leave
leaveRequestSchema.methods.approve = function(approvedBy, notes = null) {
  this.status = 'approved';
  this.approvedBy = approvedBy;
  this.approvedAt = new Date();
  if (notes) {
    this.rejectionReason = notes; // Using same field for admin notes
  }
  return this.save();
};

// Method to reject leave
leaveRequestSchema.methods.reject = function(approvedBy, reason) {
  this.status = 'rejected';
  this.approvedBy = approvedBy;
  this.rejectionReason = reason;
  return this.save();
};

// Static method to check for overlapping leaves
leaveRequestSchema.statics.checkOverlap = async function(studentId, fromDate, toDate, excludeId = null) {
  const query = {
    studentId,
    status: { $in: ['pending', 'approved'] },
    $or: [
      { fromDate: { $lte: fromDate }, toDate: { $gte: fromDate } },
      { fromDate: { $lte: toDate }, toDate: { $gte: toDate } },
      { fromDate: { $gte: fromDate }, toDate: { $lte: toDate } }
    ]
  };
  
  if (excludeId) {
    query._id = { $ne: excludeId };
  }
  
  return this.findOne(query);
};

module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);
