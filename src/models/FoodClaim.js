const mongoose = require('mongoose');

const foodClaimSchema = new mongoose.Schema({
  foodId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ExcessFood',
    required: true,
  },
  claimedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  claimTime: {
    type: Date,
    default: Date.now,
  },
  claimType: {
    type: String,
    enum: ['ngo', 'student', 'staff'],
    required: true,
  },
  claimedQuantity: {
    type: Number,
    required: true,
    min: 1,
  },
  pickupTime: {
    type: Date,
  },
  actualPickupTime: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['claimed', 'picked-up', 'no-show'],
    default: 'claimed',
  },
  notes: {
    type: String,
    maxlength: 200,
  },
  feedback: {
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      maxlength: 200,
    }
  },
}, {
  timestamps: true,
});

// Indexes
foodClaimSchema.index({ foodId: 1 });
foodClaimSchema.index({ claimedBy: 1 });
foodClaimSchema.index({ claimTime: -1 });
foodClaimSchema.index({ status: 1 });
foodClaimSchema.index({ claimType: 1 });

// Compound index to prevent duplicate claims
foodClaimSchema.index(
  { foodId: 1, claimedBy: 1 },
  { unique: true }
);

// Virtual for claim age
foodClaimSchema.virtual('claimAgeInHours').get(function() {
  return Math.floor((Date.now() - this.claimTime) / (1000 * 60 * 60));
});

// Virtual for is pickup overdue (more than 2 hours after scheduled pickup)
foodClaimSchema.virtual('isPickupOverdue').get(function() {
  if (!this.pickupTime || this.status !== 'claimed') return false;
  return new Date() > new Date(this.pickupTime.getTime() + 2 * 60 * 60 * 1000);
});

// Method to mark as picked up
foodClaimSchema.methods.markAsPickedUp = function() {
  this.status = 'picked-up';
  this.actualPickupTime = new Date();
  return this.save();
};

// Method to mark as no-show
foodClaimSchema.methods.markAsNoShow = function() {
  this.status = 'no-show';
  return this.save();
};

// Method to add feedback
foodClaimSchema.methods.addFeedback = function(rating, comment = null) {
  this.feedback = { rating, comment };
  return this.save();
};

// Static method to get claims by user
foodClaimSchema.statics.getByUser = function(userId, status = null) {
  const query = { claimedBy: userId };
  if (status) {
    query.status = status;
  }
  
  return this.find(query)
    .populate('foodId', 'mealType quantity expiryTime')
    .sort({ claimTime: -1 });
};

// Static method to get claims by type
foodClaimSchema.statics.getByType = function(claimType, startDate = null, endDate = null) {
  const query = { claimType };
  
  if (startDate || endDate) {
    query.claimTime = {};
    if (startDate) query.claimTime.$gte = startDate;
    if (endDate) query.claimTime.$lte = endDate;
  }
  
  return this.find(query)
    .populate('claimedBy', 'name email')
    .populate('foodId', 'mealType quantity')
    .sort({ claimTime: -1 });
};

module.exports = mongoose.model('FoodClaim', foodClaimSchema);
