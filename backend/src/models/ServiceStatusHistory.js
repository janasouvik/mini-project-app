const mongoose = require('mongoose');

const serviceStatusHistorySchema = new mongoose.Schema(
  {
    serviceRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceRequest',
      required: true,
    },
    previousStatus: {
      type: String,
      default: null,
    },
    newStatus: {
      type: String,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedByRole: {
      type: String,
      enum: ['customer', 'mechanic', 'admin', 'system'],
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number],
      },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

serviceStatusHistorySchema.index({ serviceRequestId: 1, createdAt: 1 });

const ServiceStatusHistory = mongoose.model('ServiceStatusHistory', serviceStatusHistorySchema);

module.exports = ServiceStatusHistory;
