const mongoose = require('mongoose');

const excessFoodSchema = new mongoose.Schema({
  hostelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: true,
  },
  mealType: {
    type: String,
    enum: ['breakfast', 'lunch', 'dinner'],
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  unit: {
    type: String,
    enum: ['servings', 'plates', 'kg', 'liters'],
    required: true,
    default: 'servings',
  },
  description: {
    type: String,
    trim: true,
    maxlength: 200,
  },
  expiryTime: {
    type: Date,
    required: true,
  },
  status: {
    type: String,
    enum: ['available', 'claimed', 'expired', 'cancelled'],
    default: 'available',
  },
  claimedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  claimTime: {
    type: Date,
  },
  claimType: {
    type: String,
    enum: ['ngo', 'student', 'staff'],
  },
  images: [{
    url: String,
    publicId: String,
  }],
  pickupInstructions: {
    type: String,
    maxlength: 300,
  },
  claimedQuantity: {
    type: Number,
    min: 0,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

// Indexes
excessFoodSchema.index({ hostelId: 1 });
excessFoodSchema.index({ status: 1 });
excessFoodSchema.index({ expiryTime: 1 });
excessFoodSchema.index({ mealType: 1 });
excessFoodSchema.index({ claimedBy: 1 });

// TTL index to automatically expire documents after 7 days
excessFoodSchema.index({ expiryTime: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

// Virtual for time remaining
excessFoodSchema.virtual('timeRemaining').get(function() {
  if (this.status !== 'available') return null;
  const now = new Date();
  const diffMs = this.expiryTime - now;
  if (diffMs <= 0) return 'Expired';
  
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
});

// Virtual for is expiring soon (within 1 hour)
excessFoodSchema.virtual('isExpiringSoon').get(function() {
  return this.status === 'available' && 
         (this.expiryTime - new Date()) <= (60 * 60 * 1000);
});

// Method to claim food
excessFoodSchema.methods.claim = function(claimedBy, claimType, claimedQuantity = null) {
  this.status = 'claimed';
  this.claimedBy = claimedBy;
  this.claimTime = new Date();
  this.claimType = claimType;
  if (claimedQuantity) {
    this.claimedQuantity = claimedQuantity;
  }
  return this.save();
};

// Method to mark as expired
excessFoodSchema.methods.expire = function() {
  this.status = 'expired';
  return this.save();
};

// Static method to get available food
excessFoodSchema.statics.getAvailable = function(hostelId = null) {
  const query = { 
    status: 'available',
    expiryTime: { $gt: new Date() }
  };
  
  if (hostelId) {
    query.hostelId = hostelId;
  }
  
  return this.find(query)
    .populate('hostelId', 'name location')
    .populate('createdBy', 'name')
    .sort({ expiryTime: 1 });
};

// Static method to get expiring food (within 2 hours)
excessFoodSchema.statics.getExpiringSoon = function(hostelId = null) {
  const twoHoursFromNow = new Date(Date.now() + 2 * 60 * 60 * 1000);
  
  const query = {
    status: 'available',
    expiryTime: { $lte: twoHoursFromNow, $gt: new Date() }
  };
  
  if (hostelId) {
    query.hostelId = hostelId;
  }
  
  return this.find(query)
    .populate('hostelId', 'name location')
    .sort({ expiryTime: 1 });
};

module.exports = mongoose.model('ExcessFood', excessFoodSchema);
