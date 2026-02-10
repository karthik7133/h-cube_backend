const mongoose = require('mongoose');

const hostelSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  location: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  totalRooms: {
    type: Number,
    required: true,
    min: 1,
  },
  wardenId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  capacity: {
    type: Number,
    required: true,
    min: 1,
  },
  currentOccupancy: {
    type: Number,
    default: 0,
    min: 0,
  },
  facilities: [{
    type: String,
    trim: true,
  }],
  rules: [{
    type: String,
    trim: true,
  }],
  contactInfo: {
    phone: String,
    email: String,
    address: String,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Indexes
hostelSchema.index({ name: 1 });
hostelSchema.index({ wardenId: 1 });
hostelSchema.index({ isActive: 1 });

// Virtual for availability
hostelSchema.virtual('availableRooms').get(function() {
  return Math.max(0, this.totalRooms - this.currentOccupancy);
});

// Virtual for occupancy percentage
hostelSchema.virtual('occupancyPercentage').get(function() {
  return this.totalRooms > 0 ? (this.currentOccupancy / this.totalRooms) * 100 : 0;
});

// Method to update occupancy
hostelSchema.methods.updateOccupancy = function(change) {
  this.currentOccupancy = Math.max(0, Math.min(this.totalRooms, this.currentOccupancy + change));
  return this.save();
};

module.exports = mongoose.model('Hostel', hostelSchema);
