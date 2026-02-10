# H-Cube Hostel Management System Backend

A comprehensive, scalable Node.js backend for hostel management with Firebase authentication, MongoDB database, and advanced features including food waste reduction, maintenance tracking, and analytics.

## 🚀 Features

### Core Functionality
- **Firebase Authentication** with role-based access control
- **MongoDB** with Mongoose ODM for data persistence
- **Cloudinary** integration for image uploads
- **Real-time notifications** and email/SMS alerts
- **Automated cron jobs** for system maintenance
- **Advanced analytics** and reporting
- **Rate limiting** and security middleware

### Hostel Management Modules
- **User Management** (Students, Admin, Staff, NGOs)
- **Complaint System** with tracking and resolution
- **Maintenance Tasks** with scheduling and assignment
- **Leave/Out-Pass Management** with approval workflow
- **Mess Feedback** with ratings and analytics
- **Food Waste Reduction** with NGO claiming system
- **Visitor Management** with check-in/check-out tracking

### Technical Features
- **RESTful API** with comprehensive endpoints
- **Real-time countdown** for food expiry
- **Automated notifications** for various events
- **Daily/Weekly/Monthly reports** and analytics
- **Image upload** and management
- **Security** with helmet, CORS, and rate limiting
- **Error handling** and logging
- **Environment-based configuration**

## 📋 Prerequisites

- Node.js >= 16.0.0
- MongoDB Atlas or local MongoDB instance
- Firebase project with Authentication enabled
- Cloudinary account for image uploads

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd h-cube_backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Update `.env` with your configuration:
   ```env
   # MongoDB Configuration
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/database

   # Server Configuration
   PORT=5000
   NODE_ENV=development

   # Firebase Configuration
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_CLIENT_EMAIL=your-client-email
   FIREBASE_PRIVATE_KEY=your-private-key
   FIREBASE_DATABASE_URL=https://your-project-id.firebaseio.com

   # Cloudinary Configuration
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret

   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key
   JWT_EXPIRE=7d

   # CORS Configuration
   FRONTEND_URL=http://localhost:3000
   ```

4. **Create logs directory**
   ```bash
   mkdir logs
   ```

## 🚀 Running the Application

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The server will start on `http://localhost:5000`

## 📚 API Documentation

### Base URL
```
http://localhost:5000/api
```

### Authentication Endpoints
```
POST /api/auth/register     - Register new user
POST /api/auth/login        - Login user
GET  /api/auth/me           - Get current user profile
PUT  /api/auth/profile      - Update profile
POST /api/auth/logout       - Logout user
```

### User Management
```
GET    /api/users/profile     - Get user profile
PUT    /api/users/profile     - Update user profile
POST   /api/users/profile-photo - Upload profile photo
GET    /api/users/all         - Get all users (Admin)
GET    /api/users/:id         - Get user by ID (Admin)
PUT    /api/users/:id/status - Update user status (Admin)
DELETE /api/users/:id         - Delete user (Admin)
```

### Hostel Management
```
GET    /api/hostels           - Get all hostels
POST   /api/hostels           - Create hostel (Admin)
GET    /api/hostels/:id       - Get hostel by ID
PUT    /api/hostels/:id       - Update hostel (Admin)
DELETE /api/hostels/:id       - Delete hostel (Admin)
GET    /api/hostels/:id/residents - Get hostel residents (Admin/Staff)
GET    /api/hostels/:id/statistics - Get hostel statistics (Admin/Staff)
```

### Complaint Management
```
POST /api/complaints          - Create complaint
GET  /api/complaints/my       - Get my complaints
GET  /api/complaints/:id      - Get complaint by ID
PUT  /api/complaints/:id/status - Update complaint status (Admin/Staff)
GET  /api/complaints/hostel/:hostelId - Get hostel complaints (Admin)
PUT  /api/complaints/:id/assign - Assign complaint (Admin)
```

### Maintenance Tasks
```
POST /api/maintenance         - Create maintenance task (Admin)
GET  /api/maintenance         - Get maintenance tasks
GET  /api/maintenance/:id     - Get task by ID
PUT  /api/maintenance/:id/complete - Complete task (Staff)
GET  /api/maintenance/assigned - Get assigned tasks (Staff)
```

### Leave Management
```
POST /api/leave/apply         - Apply for leave
GET  /api/leave/my            - Get my leaves
PUT  /api/leave/:id/approve   - Approve leave (Admin)
PUT  /api/leave/:id/reject    - Reject leave (Admin)
GET  /api/leave/pending       - Get pending leaves (Admin)
```

### Mess Feedback
```
POST /api/feedback            - Submit feedback
GET  /api/feedback/my         - Get my feedbacks
GET  /api/feedback/analytics/:hostelId - Get analytics (Admin)
GET  /api/feedback/trends/:hostelId - Get trends (Admin)
```

### Food Management
```
POST /api/food                - Add excess food (Admin)
GET  /api/food/available      - Get available food
POST /api/food/:id/claim      - Claim food
GET  /api/food/claims/my      - Get my claims
GET  /api/food/expiring-soon  - Get expiring soon food
```

### Visitor Management
```
POST /api/visitors            - Add visitor
GET  /api/visitors/my         - Get my visitors
PUT  /api/visitors/:id/checkout - Checkout visitor
GET  /api/visitors/active/:hostelId - Get active visitors (Admin)
```

## 🔧 Configuration

### Firebase Setup
1. Create a Firebase project
2. Enable Authentication
3. Generate service account key
4. Add Firebase credentials to `.env`

### MongoDB Setup
1. Create MongoDB Atlas cluster
2. Add connection string to `.env`
3. Create database indexes for performance

### Cloudinary Setup
1. Create Cloudinary account
2. Add cloud name, API key, and secret to `.env`

## 📊 Analytics & Reporting

The system provides comprehensive analytics:

### Daily Reports
- User activity summary
- Complaint resolution metrics
- Maintenance task completion
- Food waste reduction statistics
- Visitor management summary

### Weekly Reports
- Trend analysis across all modules
- Performance comparisons
- Resource utilization metrics

### Monthly Reports
- Long-term trend analysis
- KPI tracking
- Recommendations for improvement

## 🔄 Cron Jobs

The system includes automated jobs:

### Food Expiry Management
- **Every minute**: Check for expired food
- **Every 30 minutes**: Notify about expiring food
- **Every hour**: Process unclaimed pickups
- **Daily at 6 AM**: Send food waste report

### Maintenance Management
- **Every hour**: Check for overdue tasks
- **Daily at 8 AM**: Send task summary
- **Every 6 hours**: Remind about pending tasks

### Visitor Management
- **Every 30 minutes**: Check overstaying visitors
- **Daily at 9 PM**: Send visitor summary
- **Every hour**: Remind about checkout times

### Analytics & Reporting
- **Daily at 7 AM**: Daily analytics report
- **Weekly on Monday**: Weekly analytics report
- **Monthly on 1st**: Monthly analytics report

## 🛡️ Security Features

- **Firebase Authentication** with JWT tokens
- **Role-based access control** (Student, Admin, Staff, NGO)
- **Rate limiting** to prevent abuse
- **Input validation** and sanitization
- **CORS configuration** for cross-origin requests
- **Helmet.js** for security headers
- **File upload restrictions** and validation

## 📝 Logging

The system uses Winston for structured logging:
- Error logs: `logs/error.log`
- Combined logs: `logs/combined.log`
- Console output in development

## 🚀 Deployment

### Environment Variables for Production
```env
NODE_ENV=production
PORT=5000
MONGODB_URI=your-production-mongodb-uri
FRONTEND_URL=your-production-frontend-url
```

### PM2 Configuration
```json
{
  "name": "h-cube-backend",
  "script": "server.js",
  "instances": "max",
  "exec_mode": "cluster",
  "env": {
    "NODE_ENV": "production"
  }
}
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Email: support@h-cube.com
- Documentation: [API Docs](http://localhost:5000/api)

## 🎯 Key Features Highlight

### Food Waste Reduction System
- Real-time food expiry countdown
- NGO and student claiming system
- Automated notifications for expiring food
- Waste reduction analytics and reporting

### Advanced Analytics
- Real-time dashboard metrics
- Trend analysis and predictions
- Performance KPI tracking
- Automated report generation

### Smart Notifications
- Multi-channel notifications (Email, SMS, Push)
- Context-aware alerts
- Automated reminders and follow-ups
- Emergency notification system

This backend provides a solid foundation for a modern hostel management system with innovative features like food waste reduction and comprehensive analytics.
