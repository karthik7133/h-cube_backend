const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const { Hostel } = require('./src/models');

async function findHostel() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        const hostel = await Hostel.findOne();
        if (hostel) {
            console.log('FOUND_HOSTEL_ID:', hostel._id.toString());
        } else {
            console.log('NO_HOSTELS_FOUND');
        }

        await mongoose.disconnect();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

findHostel();
