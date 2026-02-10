const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const { ExcessFood, Hostel, User } = require('./src/models');

async function cleanupBadFoodData() {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('Connected to MongoDB');

    // Find all ExcessFood documents with validation issues
    const problematicFoods = await ExcessFood.find({
      $or: [
        { hostelId: { $type: 'string' } }, // hostelId is string instead of ObjectId
        { quantity: { $type: 'string' } },  // quantity is string instead of Number
        { createdBy: { $exists: false } }     // missing createdBy field
      ]
    });

    console.log(`Found ${problematicFoods.length} problematic ExcessFood documents`);

    // Get a valid user and hostel for replacement
    let validUser = await User.findOne();
    let validHostel = await Hostel.findOne();

    // Create a sample hostel if none exists
    if (!validHostel) {
      console.log('Creating sample hostel...');
      validHostel = new Hostel({
        name: 'Main Hostel',
        location: 'Campus Area',
        totalRooms: 100,
        capacity: 200,
        wardenId: validUser ? validUser._id : null,
        contactInfo: {
          phone: '+1234567890',
          email: 'hostel@example.com',
          address: 'Campus Area, City'
        }
      });
      
      if (!validUser) {
        // Create a sample user if none exists
        console.log('Creating sample user...');
        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash('admin123', 12);
        validUser = new User({
          name: 'Admin User',
          email: 'admin@example.com',
          password: hashedPassword,
          role: 'admin',
          isActive: true
        });
        await validUser.save();
        validHostel.wardenId = validUser._id;
      }
      
      await validHostel.save();
      console.log('Sample hostel created');
    }

    if (!validUser) {
      console.log('No valid user found in database');
      return;
    }

    // Fix each problematic document
    for (const food of problematicFoods) {
      let updateData = {};

      // Fix hostelId if it's a string
      if (typeof food.hostelId === 'string') {
        updateData.hostelId = validHostel._id;
        console.log(`Fixing hostelId for food ${food._id}: ${food.hostelId} -> ${validHostel._id}`);
      }

      // Fix quantity if it's a string
      if (typeof food.quantity === 'string') {
        // Try to extract number from string like "10 kg rice"
        const match = food.quantity.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)/);
        if (match) {
          updateData.quantity = parseFloat(match[1]);
          updateData.unit = match[2] || 'servings';
          console.log(`Fixing quantity for food ${food._id}: ${food.quantity} -> ${updateData.quantity} ${updateData.unit}`);
        } else {
          // Just try to convert to number
          const num = parseFloat(food.quantity);
          if (!isNaN(num)) {
            updateData.quantity = num;
            console.log(`Fixing quantity for food ${food._id}: ${food.quantity} -> ${num}`);
          }
        }
      }

      // Fix missing createdBy
      if (!food.createdBy) {
        updateData.createdBy = validUser._id;
        console.log(`Fixing createdBy for food ${food._id}: missing -> ${validUser._id}`);
      }

      // Update the document
      if (Object.keys(updateData).length > 0) {
        await ExcessFood.updateOne({ _id: food._id }, updateData);
      }
    }

    console.log('Cleanup completed successfully');

  } catch (error) {
    console.error('Cleanup error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('Database connection closed');
  }
}

// Run the cleanup
cleanupBadFoodData();
