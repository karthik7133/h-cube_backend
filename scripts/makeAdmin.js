const mongoose = require('mongoose');
const { User } = require('../src/models');
require('dotenv').config();

// Script to update a user to admin role
const makeAdmin = async (email) => {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/h-cube');
    console.log('Connected to MongoDB');

    // Find and update user
    const user = await User.findOne({ email });
    
    if (!user) {
      console.log(`User with email ${email} not found`);
      return;
    }

    user.role = 'admin';
    await user.save();
    
    console.log(`✅ User ${email} is now an admin!`);
    console.log(`User details:`, {
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
  }
};

// Get email from command line argument
const email = process.argv[2];

if (!email) {
  console.log('Usage: node makeAdmin.js <user-email>');
  console.log('Example: node makeAdmin.js user@example.com');
  process.exit(1);
}

makeAdmin(email);
