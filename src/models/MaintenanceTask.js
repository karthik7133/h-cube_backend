const mongoose = require('mongoose');

const maintenanceTaskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 500,
  },
  hostelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: true,
  },
  staffId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  category: {
    type: String,
    enum: ['electrical', 'plumbing', 'cleaning', 'carpentry', 'painting', 'general'],
    required: true,
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  status: {
    type: String,
    enum: ['pending', 'in-progress', 'completed', 'cancelled'],
    default: 'pending',
  },
  scheduledDate: {
    type: Date,
    required: true,
  },
  estimatedDuration: {
    type: Number, // in hours
    min: 0.5,
    max: 24,
  },
  completedAt: {
    type: Date,
  },
  completionNotes: {
    type: String,
    maxlength: 300,
  },
  images: [{
    url: String,
    publicId: String,
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

// Indexes
maintenanceTaskSchema.index({ hostelId: 1 });
maintenanceTaskSchema.index({ staffId: 1 });
maintenanceTaskSchema.index({ status: 1 });
maintenanceTaskSchema.index({ scheduledDate: 1 });
maintenanceTaskSchema.index({ category: 1 });

// Virtual for task age
maintenanceTaskSchema.virtual('isOverdue').get(function() {
  return this.status === 'pending' && new Date() > this.scheduledDate;
});

// Method to complete task
maintenanceTaskSchema.methods.complete = function(notes = null) {
  this.status = 'completed';
  this.completedAt = new Date();
  if (notes) {
    this.completionNotes = notes;
  }
  return this.save();
};

// Static method to get tasks by staff and status
maintenanceTaskSchema.statics.getByStaffAndStatus = function(staffId, status) {
  return this.find({ staffId, status })
    .populate('hostelId', 'name')
    .populate('createdBy', 'name')
    .sort({ scheduledDate: 1 });
};

module.exports = mongoose.model('MaintenanceTask', maintenanceTaskSchema);
