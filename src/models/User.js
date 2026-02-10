const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  firebaseUid: {
    type: String,
    required: true,
    unique: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  role: {
    type: String,
    enum: ['student', 'admin', 'staff', 'ngo'],
    required: true,
    default: 'student',
  },
  hostelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: false,  // Optional - can be assigned later
  },
  roomNumber: {
    type: String,
    trim: true,
    required: false,  // Optional - can be assigned later
  },
  phone: {
    type: String,
    trim: true,
    required: false,  // Optional - not all users provide phone during signup
    default: '',
  },
  profilePhoto: {
    url: String,
    publicId: String,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  lastLogin: {
    type: Date,
  },
  fcmToken: {
    type: String,
    trim: true,
  },
}, {
  timestamps: true,
});

// Indexes for better performance
userSchema.index({ email: 1 });
userSchema.index({ firebaseUid: 1 });
userSchema.index({ role: 1 });
userSchema.index({ hostelId: 1 });

// Virtual for user's full profile
userSchema.virtual('profile').get(function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    hostelId: this.hostelId,
    roomNumber: this.roomNumber,
    phone: this.phone,
    profilePhoto: this.profilePhoto,
    isActive: this.isActive,
  };
});

// Method to update last login
userSchema.methods.updateLastLogin = function () {
  this.lastLogin = new Date();
  return this.save();
};

module.exports = mongoose.model('User', userSchema);
