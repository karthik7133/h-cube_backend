const mongoose = require('mongoose');

const messFeedbackSchema = new mongoose.Schema({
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
  date: {
    type: Date,
    required: true,
  },
  mealType: {
    type: String,
    enum: ['breakfast', 'lunch', 'dinner'],
    required: true,
  },
  foodQuality: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  cleanliness: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  taste: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  service: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  comment: {
    type: String,
    trim: true,
    maxlength: 300,
  },
  images: [{
    url: String,
    publicId: String,
  }],
}, {
  timestamps: true,
});

// Indexes
messFeedbackSchema.index({ studentId: 1 });
messFeedbackSchema.index({ hostelId: 1 });
messFeedbackSchema.index({ date: -1 });
messFeedbackSchema.index({ mealType: 1 });

// Compound index to prevent duplicate feedback for same meal
messFeedbackSchema.index(
  { studentId: 1, date: 1, mealType: 1 },
  { unique: true }
);

// Virtual for overall rating
messFeedbackSchema.virtual('overallRating').get(function() {
  const ratings = [this.foodQuality, this.cleanliness, this.taste, this.quantity, this.service];
  return (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1);
});

// Static method to get feedback analytics
messFeedbackSchema.statics.getAnalytics = function(hostelId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        hostelId: mongoose.Types.ObjectId(hostelId),
        date: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
          mealType: "$mealType"
        },
        avgFoodQuality: { $avg: "$foodQuality" },
        avgCleanliness: { $avg: "$cleanliness" },
        avgTaste: { $avg: "$taste" },
        avgQuantity: { $avg: "$quantity" },
        avgService: { $avg: "$service" },
        totalFeedbacks: { $sum: 1 },
        overallRating: {
          $avg: {
            $avg: ["$foodQuality", "$cleanliness", "$taste", "$quantity", "$service"]
          }
        }
      }
    },
    {
      $sort: { "_id.date": -1, "_id.mealType": 1 }
    }
  ]);
};

// Static method to get monthly trends
messFeedbackSchema.statics.getMonthlyTrends = function(hostelId, months = 6) {
  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);

  return this.aggregate([
    {
      $match: {
        hostelId: mongoose.Types.ObjectId(hostelId),
        date: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: {
          month: { $dateToString: { format: "%Y-%m", date: "$date" } }
        },
        avgOverallRating: {
          $avg: {
            $avg: ["$foodQuality", "$cleanliness", "$taste", "$quantity", "$service"]
          }
        },
        totalFeedbacks: { $sum: 1 }
      }
    },
    {
      $sort: { "_id.month": 1 }
    }
  ]);
};

module.exports = mongoose.model('MessFeedback', messFeedbackSchema);
