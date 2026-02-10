const mongoose = require('mongoose');

const visitorLogSchema = new mongoose.Schema({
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
  visitorName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  visitorPhone: {
    type: String,
    required: true,
    trim: true,
  },
  visitorEmail: {
    type: String,
    trim: true,
    lowercase: true,
  },
  purpose: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  relationship: {
    type: String,
    enum: ['parent', 'sibling', 'friend', 'relative', 'delivery', 'other'],
    required: true,
  },
  inTime: {
    type: Date,
    default: Date.now,
    required: true,
  },
  outTime: {
    type: Date,
  },
  expectedOutTime: {
    type: Date,
    required: true,
  },
  idProof: {
    type: String,
    enum: ['aadhar', 'voter', 'driving', 'passport', 'other'],
    required: true,
  },
  idProofNumber: {
    type: String,
    required: true,
    trim: true,
  },
  itemsCarried: {
    type: String,
    maxlength: 200,
  },
  status: {
    type: String,
    enum: ['active', 'checked-out', 'overstay'],
    default: 'active',
  },
  notes: {
    type: String,
    maxlength: 300,
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  checkoutBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, {
  timestamps: true,
});

// Indexes
visitorLogSchema.index({ studentId: 1 });
visitorLogSchema.index({ hostelId: 1 });
visitorLogSchema.index({ inTime: -1 });
visitorLogSchema.index({ status: 1 });
visitorLogSchema.index({ visitorPhone: 1 });

// Virtual for visit duration
visitorLogSchema.virtual('visitDuration').get(function() {
  if (!this.outTime) return null;
  const diffMs = this.outTime - this.inTime;
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${minutes}m`;
});

// Virtual for is overstay
visitorLogSchema.virtual('isOverstay').get(function() {
  if (this.status !== 'active') return false;
  return new Date() > this.expectedOutTime;
});

// Method to check out visitor
visitorLogSchema.methods.checkOut = function(checkedOutBy) {
  this.outTime = new Date();
  this.status = 'checked-out';
  this.checkoutBy = checkedOutBy;
  return this.save();
};

// Method to mark as overstay
visitorLogSchema.methods.markOverstay = function() {
  this.status = 'overstay';
  return this.save();
};

// Static method to get active visitors
visitorLogSchema.statics.getActiveVisitors = function(hostelId = null) {
  const query = { status: 'active' };
  if (hostelId) {
    query.hostelId = hostelId;
  }
  
  return this.find(query)
    .populate('studentId', 'name roomNumber')
    .populate('approvedBy', 'name')
    .sort({ inTime: -1 });
};

// Static method to get overstaying visitors
visitorLogSchema.statics.getOverstayingVisitors = function(hostelId = null) {
  const query = {
    status: 'active',
    expectedOutTime: { $lt: new Date() }
  };
  
  if (hostelId) {
    query.hostelId = hostelId;
  }
  
  return this.find(query)
    .populate('studentId', 'name roomNumber')
    .sort({ expectedOutTime: 1 });
};

// Static method to get visitor statistics
visitorLogSchema.statics.getStatistics = function(hostelId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        hostelId: mongoose.Types.ObjectId(hostelId),
        inTime: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: "%Y-%m-%d", date: "$inTime" } }
        },
        totalVisitors: { $sum: 1 },
        averageVisitDuration: {
          $avg: {
            $cond: {
              if: { $ne: ["$outTime", null] },
              then: { $subtract: ["$outTime", "$inTime"] },
              else: null
            }
          }
        },
        overstays: {
          $sum: {
            $cond: [{ $eq: ["$status", "overstay"] }, 1, 0]
          }
        }
      }
    },
    {
      $sort: { "_id.date": -1 }
    }
  ]);
};

module.exports = mongoose.model('VisitorLog', visitorLogSchema);
