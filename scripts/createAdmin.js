const mongoose = require('mongoose');
const { User } = require('../src/models');
require('dotenv').config();

// Initialize Firebase Admin with service account file directly
const admin = require('firebase-admin');
const serviceAccount = require('../../my-h-cube-roject-firebase-adminsdk-fbsvc-e1c0e8958e.json');

// Initialize Firebase if not already initialized
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com`
  });
}

const auth = admin.auth();

// Admin credentials (matching frontend config)
const ADMIN_CREDENTIALS = {
  email: 'admin@hcube.com',
  password: 'Admin@123456',
  name: 'System Administrator',
  role: 'admin',
  phone: '+1234567890'
};

// Create admin user in Firebase and MongoDB
const createAdminUser = async () => {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/h-cube');
    console.log('Connected to MongoDB');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: ADMIN_CREDENTIALS.email });
    if (existingAdmin) {
      console.log('✅ Admin user already exists!');
      console.log(`Email: ${ADMIN_CREDENTIALS.email}`);
      console.log('You can use these credentials to login.');
      return;
    }

    // Create admin user in Firebase
    const userRecord = await auth.createUser({
      email: ADMIN_CREDENTIALS.email,
      password: ADMIN_CREDENTIALS.password,
      displayName: ADMIN_CREDENTIALS.name,
    });

    console.log('✅ Firebase admin user created');

    // Create admin user in MongoDB
    const adminUser = new User({
      firebaseUid: userRecord.uid,
      name: ADMIN_CREDENTIALS.name,
      email: ADMIN_CREDENTIALS.email,
      role: ADMIN_CREDENTIALS.role,
      phone: ADMIN_CREDENTIALS.phone,
    });

    await adminUser.save();
    console.log('✅ MongoDB admin user created');

    console.log('\n🎉 Admin user created successfully!');
    console.log('=====================================');
    console.log(`📧 Email: ${ADMIN_CREDENTIALS.email}`);
    console.log(`🔑 Password: ${ADMIN_CREDENTIALS.password}`);
    console.log('=====================================');
    console.log('\nYou can now login to the admin panel at:');
    console.log('http://localhost:5173/login');

  } catch (error) {
    console.error('❌ Error creating admin user:', error);
    
    if (error.code === 'auth/email-already-exists') {
      console.log('\n⚠️  Admin already exists in Firebase. Creating MongoDB record...');
      // Handle case where Firebase user exists but MongoDB doesn't
      try {
        const userRecord = await auth.getUserByEmail(ADMIN_CREDENTIALS.email);
        const adminUser = new User({
          firebaseUid: userRecord.uid,
          name: ADMIN_CREDENTIALS.name,
          email: ADMIN_CREDENTIALS.email,
          role: ADMIN_CREDENTIALS.role,
          phone: ADMIN_CREDENTIALS.phone,
        });
        await adminUser.save();
        console.log('✅ MongoDB admin user created successfully!');
      } catch (mongoError) {
        console.error('❌ Error creating MongoDB user:', mongoError);
      }
    }
  } finally {
    await mongoose.disconnect();
  }
};

console.log('🔧 Creating admin user...');
createAdminUser();
