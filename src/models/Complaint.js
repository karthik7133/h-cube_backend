const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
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
  roomNumber: {
    type: String,
    required: true,
    trim: true,
  },
  category: {
    type: String,
    enum: ['electricity', 'water', 'cleaning', 'furniture', 'other'],
    required: true,
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 500,
  },
  status: {
    type: String,
    enum: ['pending', 'in-progress', 'resolved', 'rejected'],
    default: 'pending',
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  assignedStaffId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  images: [{
    url: String,
    publicId: String,
  }],
  adminNotes: {
    type: String,
    maxlength: 300,
  },
  staffNotes: {
    type: String,
    maxlength: 300,
  },
  resolvedAt: {
    type: Date,
  },
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, {
  timestamps: true,
});

// Indexes
complaintSchema.index({ studentId: 1 });
complaintSchema.index({ hostelId: 1 });
complaintSchema.index({ status: 1 });
complaintSchema.index({ category: 1 });
complaintSchema.index({ assignedStaffId: 1 });
complaintSchema.index({ createdAt: -1 });

// Virtual for complaint age
complaintSchema.virtual('ageInHours').get(function() {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60));
});

// Method to update status
complaintSchema.methods.updateStatus = function(status, updatedBy, notes = null) {
  this.status = status;
  if (status === 'resolved') {
    this.resolvedAt = new Date();
    this.resolvedBy = updatedBy;
  }
  if (notes && updatedBy.role === 'admin') {
    this.adminNotes = notes;
  } else if (notes && updatedBy.role === 'staff') {
    this.staffNotes = notes;
  }
  return this.save();
};

// Static method to get complaints by hostel and status
complaintSchema.statics.getByHostelAndStatus = function(hostelId, status) {
  return this.find({ hostelId, status })
    .populate('studentId', 'name email roomNumber')
    .populate('assignedStaffId', 'name email')
    .sort({ createdAt: -1 });
};

module.exports = mongoose.model('Complaint', complaintSchema);
