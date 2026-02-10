const { MaintenanceTask, User, Hostel } = require('../models');
const ApiResponse = require('../utils/responseHelper');
const logger = require('../utils/logger');
const { uploadImage, deleteImage } = require('../config/cloudinary');

// Create maintenance task (Admin only)
const createMaintenanceTask = async (req, res) => {
  try {
    const {
      title,
      description,
      hostelId,
      staffId,
      category,
      priority,
      scheduledDate,
      estimatedDuration
    } = req.body;

    const createdBy = req.user._id;

    // Verify hostel exists
    const hostel = await Hostel.findById(hostelId);
    if (!hostel) {
      return ApiResponse.notFound(res, 'Hostel not found');
    }

    // Verify staff exists and belongs to same hostel
    const staff = await User.findById(staffId);
    if (!staff || staff.role !== 'staff' || staff.hostelId.toString() !== hostelId) {
      return ApiResponse.error(res, 'Invalid staff assigned', 400);
    }

    const task = new MaintenanceTask({
      title,
      description,
      hostelId,
      staffId,
      category,
      priority: priority || 'medium',
      scheduledDate: new Date(scheduledDate),
      estimatedDuration,
      createdBy,
    });

    // Handle image uploads
    if (req.files && req.files.length > 0) {
      const uploadPromises = req.files.map(async (file) => {
        const result = await uploadImage(file.buffer, 'maintenance');
        return {
          url: result.url,
          publicId: result.publicId,
        };
      });

      task.images = await Promise.all(uploadPromises);
    }

    await task.save();

    await task.populate([
      { path: 'hostelId', select: 'name' },
      { path: 'staffId', select: 'name email' },
      { path: 'createdBy', select: 'name' }
    ]);

    logger.info(`Maintenance task created: ${task._id} by ${req.user.email}`);

    ApiResponse.success(res, { task }, 'Maintenance task created successfully', 201);

  } catch (error) {
    logger.error('Create maintenance task error:', error);
    ApiResponse.error(res, 'Failed to create maintenance task');
  }
};

// Get maintenance tasks (Admin/Staff only)
const getMaintenanceTasks = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, category, priority, hostelId } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = {};
    if (status) query.status = status;
    if (category) query.category = category;
    if (priority) query.priority = priority;
    if (hostelId) query.hostelId = hostelId;

    // Staff can only see their assigned tasks
    if (req.user.role === 'staff') {
      query.staffId = req.user._id;
    }

    const tasks = await MaintenanceTask.find(query)
      .populate('hostelId', 'name')
      .populate('staffId', 'name email')
      .populate('createdBy', 'name')
      .sort({ scheduledDate: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await MaintenanceTask.countDocuments(query);

    ApiResponse.success(res, {
      tasks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get maintenance tasks error:', error);
    ApiResponse.error(res, 'Failed to get maintenance tasks');
  }
};

// Get hostel maintenance tasks (Admin only)
const getHostelMaintenanceTasks = async (req, res) => {
  try {
    const { hostelId } = req.params;
    const { page = 1, limit = 10, status, category, priority } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { hostelId };
    if (status) query.status = status;
    if (category) query.category = category;
    if (priority) query.priority = priority;

    const tasks = await MaintenanceTask.find(query)
      .populate('staffId', 'name email')
      .populate('createdBy', 'name')
      .sort({ scheduledDate: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await MaintenanceTask.countDocuments(query);

    ApiResponse.success(res, {
      tasks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get hostel maintenance tasks error:', error);
    ApiResponse.error(res, 'Failed to get maintenance tasks');
  }
};

// Get task by ID
const getTaskById = async (req, res) => {
  try {
    const { id } = req.params;

    let query = { _id: id };
    
    // Staff can only see their assigned tasks
    if (req.user.role === 'staff') {
      query.staffId = req.user._id;
    }

    const task = await MaintenanceTask.findOne(query)
      .populate('hostelId', 'name location')
      .populate('staffId', 'name email phone')
      .populate('createdBy', 'name email')
      .populate('completedBy', 'name email');

    if (!task) {
      return ApiResponse.notFound(res, 'Task not found');
    }

    ApiResponse.success(res, { task });

  } catch (error) {
    logger.error('Get task by ID error:', error);
    ApiResponse.error(res, 'Failed to get task');
  }
};

// Update maintenance task (Admin only)
const updateMaintenanceTask = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const task = await MaintenanceTask.findById(id);
    if (!task) {
      return ApiResponse.notFound(res, 'Task not found');
    }

    // Update allowed fields
    const allowedUpdates = [
      'title', 'description', 'category', 'priority', 
      'scheduledDate', 'estimatedDuration', 'status'
    ];
    
    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        task[field] = updates[field];
      }
    });

    // Convert scheduledDate to Date if provided
    if (updates.scheduledDate) {
      task.scheduledDate = new Date(updates.scheduledDate);
    }

    await task.save();

    await task.populate([
      { path: 'hostelId', select: 'name' },
      { path: 'staffId', select: 'name email' },
      { path: 'createdBy', select: 'name' }
    ]);

    logger.info(`Maintenance task updated: ${task._id}`);

    ApiResponse.success(res, { task }, 'Task updated successfully');

  } catch (error) {
    logger.error('Update maintenance task error:', error);
    ApiResponse.error(res, 'Failed to update task');
  }
};

// Delete maintenance task (Admin only)
const deleteMaintenanceTask = async (req, res) => {
  try {
    const { id } = req.params;

    const task = await MaintenanceTask.findById(id);
    if (!task) {
      return ApiResponse.notFound(res, 'Task not found');
    }

    // Delete images if exist
    if (task.images && task.images.length > 0) {
      const deletePromises = task.images.map(async (image) => {
        try {
          await deleteImage(image.publicId);
        } catch (error) {
          logger.warn('Failed to delete task image:', error);
        }
      });
      await Promise.all(deletePromises);
    }

    await MaintenanceTask.findByIdAndDelete(id);

    logger.info(`Maintenance task deleted: ${task._id}`);

    ApiResponse.success(res, null, 'Task deleted successfully');

  } catch (error) {
    logger.error('Delete maintenance task error:', error);
    ApiResponse.error(res, 'Failed to delete task');
  }
};

// Get assigned tasks (Staff only)
const getAssignedTasks = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, category } = req.query;
    const skip = (page - 1) * limit;

    // Build query
    const query = { staffId: req.user._id };
    if (status) query.status = status;
    if (category) query.category = category;

    const tasks = await MaintenanceTask.find(query)
      .populate('hostelId', 'name location')
      .populate('createdBy', 'name email')
      .sort({ scheduledDate: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await MaintenanceTask.countDocuments(query);

    ApiResponse.success(res, {
      tasks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      }
    });

  } catch (error) {
    logger.error('Get assigned tasks error:', error);
    ApiResponse.error(res, 'Failed to get assigned tasks');
  }
};

// Complete task (Staff only)
const completeTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { completionNotes } = req.body;

    const task = await MaintenanceTask.findOne({
      _id: id,
      staffId: req.user._id,
    });

    if (!task) {
      return ApiResponse.notFound(res, 'Task not found or not assigned to you');
    }

    if (task.status === 'completed') {
      return ApiResponse.error(res, 'Task is already completed', 400);
    }

    await task.complete(completionNotes);

    await task.populate([
      { path: 'hostelId', select: 'name' },
      { path: 'createdBy', select: 'name email' }
    ]);

    logger.info(`Task completed: ${task._id} by ${req.user.email}`);

    ApiResponse.success(res, { task }, 'Task completed successfully');

  } catch (error) {
    logger.error('Complete task error:', error);
    ApiResponse.error(res, 'Failed to complete task');
  }
};

// Update task progress (Staff only)
const updateTaskProgress = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const task = await MaintenanceTask.findOne({
      _id: id,
      staffId: req.user._id,
    });

    if (!task) {
      return ApiResponse.notFound(res, 'Task not found or not assigned to you');
    }

    if (!['pending', 'in-progress', 'cancelled'].includes(status)) {
      return ApiResponse.error(res, 'Invalid status', 400);
    }

    task.status = status;
    await task.save();

    ApiResponse.success(res, { task }, 'Task status updated successfully');

  } catch (error) {
    logger.error('Update task progress error:', error);
    ApiResponse.error(res, 'Failed to update task progress');
  }
};

// Get maintenance statistics (Admin only)
const getMaintenanceStats = async (req, res) => {
  try {
    const { hostelId } = req.params;

    const stats = await MaintenanceTask.aggregate([
      { $match: { hostelId: mongoose.Types.ObjectId(hostelId) } },
      {
        $group: {
          _id: {
            status: '$status',
            category: '$category',
          },
          count: { $sum: 1 },
          avgCompletionTime: {
            $avg: {
              $cond: {
                if: { $ne: ['$completedAt', null] },
                then: { $subtract: ['$completedAt', '$scheduledDate'] },
                else: null
              }
            }
          }
        }
      },
      {
        $group: {
          _id: '$_id.status',
          categories: {
            $push: {
              category: '$_id.category',
              count: '$count',
              avgCompletionTime: '$avgCompletionTime'
            }
          },
          total: { $sum: '$count' }
        }
      }
    ]);

    ApiResponse.success(res, { stats });

  } catch (error) {
    logger.error('Get maintenance stats error:', error);
    ApiResponse.error(res, 'Failed to get maintenance statistics');
  }
};

module.exports = {
  createMaintenanceTask,
  getMaintenanceTasks,
  getHostelMaintenanceTasks,
  getTaskById,
  updateMaintenanceTask,
  deleteMaintenanceTask,
  getAssignedTasks,
  completeTask,
  updateTaskProgress,
  getMaintenanceStats,
};
