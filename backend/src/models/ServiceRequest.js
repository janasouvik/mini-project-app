const mongoose = require('mongoose');

const BREAKDOWN_CATEGORIES = [
  'engine_problem',
  'battery_failure',
  'flat_tyre',
  'brake_problem',
  'fuel_issue',
  'electrical_problem',
  'overheating',
  'accident_assistance',
  'other',
];

const REQUEST_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'en_route',
  'arrived',
  'in_progress',
  'completed',
  'cancelled',
];

const serviceRequestSchema = new mongoose.Schema(
  {
    requestCode: {
      type: String,
      required: true,
      unique: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    mechanicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    preferredMechanicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
    },
    breakdownCategory: {
      type: String,
      enum: BREAKDOWN_CATEGORIES,
      required: true,
    },
    description: {
      type: String,
      required: [true, 'Problem description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    customerLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator(coords) {
            if (!Array.isArray(coords) || coords.length !== 2) return false;
            const [lng, lat] = coords;
            return lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
          },
          message: 'Customer location coordinates must be [longitude, latitude]',
        },
      },
    },
    addressText: {
      type: String,
      required: [true, 'Breakdown location description is required'],
      trim: true,
      maxlength: 300,
    },
    locationSource: {
      type: String,
      enum: ['gps', 'manual'],
      default: 'gps',
    },
    contactPhone: {
      type: String,
      required: [true, 'Contact phone number is required'],
      trim: true,
      match: [/^\+?[0-9]{10,15}$/, 'Valid contact phone number is required'],
    },
    additionalInstructions: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    photos: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'pending',
    },
    rejectedBy: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: '',
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    enRouteAt: { type: Date, default: null },
    arrivedAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    workPerformed: {
      type: String,
      trim: true,
      default: '',
    },
    servicePhotos: {
      type: [String],
      default: [],
    },
    estimatedCost: {
      type: Number,
      min: 0,
      default: null,
    },
    finalCost: {
      type: Number,
      min: 0,
      default: null,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'paid', 'waived'],
      default: 'unpaid',
    },
    isEmergency: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

serviceRequestSchema.index({ customerLocation: '2dsphere' });
serviceRequestSchema.index({ customerId: 1, status: 1, createdAt: -1 });
serviceRequestSchema.index({ mechanicId: 1, status: 1, createdAt: -1 });
serviceRequestSchema.index({ status: 1, createdAt: -1 });

const ServiceRequest = mongoose.model('ServiceRequest', serviceRequestSchema);

module.exports = ServiceRequest;
module.exports.BREAKDOWN_CATEGORIES = BREAKDOWN_CATEGORIES;
module.exports.REQUEST_STATUSES = REQUEST_STATUSES;
