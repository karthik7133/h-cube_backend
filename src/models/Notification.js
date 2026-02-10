const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    title: {
        type: String,
        required: true,
        trim: true,
    },
    message: {
        type: String,
        required: true,
        trim: true,
    },
    type: {
        type: String,
        enum: ['leave', 'complaint', 'system', 'announcement'],
        default: 'system',
    },
    data: {
        type: Map,
        of: String,
    },
    readStatus: {
        type: Boolean,
        default: false,
    },
}, {
    timestamps: true,
});

// Indexes for performance
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ readStatus: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
