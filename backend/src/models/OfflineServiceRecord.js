const mongoose = require('mongoose');
const { BREAKDOWN_CATEGORIES } = require('./ServiceRequest');

const offlineServiceRecordSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: 100,
    },
    customerPhone: {
      type: String,
      required: [true, 'Customer phone number is required'],
      trim: true,
      match: [/^\+?[0-9]{10,15}$/, 'Valid customer phone number is required'],
    },
    customerConsent: {
      type: Boolean,
      required: true,
      validate: {
        validator: (v) => v === true,
        message: 'Customer consent is required to record contact details',
      },
    },
    vehicleDetails: {
      vehicleType: {
        type: String,
        enum: ['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev'],
        required: true,
      },
      brand: { type: String, required: true, trim: true },
      model: { type: String, required: true, trim: true },
      registrationNumber: { type: String, required: true, trim: true, uppercase: true },
      fuelType: {
        type: String,
        enum: ['petrol', 'diesel', 'electric', 'hybrid', 'cng', 'lpg'],
        default: 'petrol',
      },
    },
    serviceLocation: {
      addressText: { type: String, required: true, trim: true, maxlength: 300 },
      coordinates: {
        type: [Number],
        default: [0, 0],
      },
    },
    breakdownCategory: {
      type: String,
      enum: BREAKDOWN_CATEGORIES,
      required: true,
    },
    workPerformed: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 1500,
    },
    serviceDate: {
      type: Date,
      required: true,
    },
    charges: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'paid_cash', 'paid_upi', 'paid_other'],
      default: 'pending',
    },
    photos: {
      type: [String],
      default: [],
    },
    syncReference: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    clientUpdatedAt: {
      type: Date,
      required: true,
    },
    syncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

offlineServiceRecordSchema.index({ createdBy: 1, serviceDate: -1 });
offlineServiceRecordSchema.index({ paymentStatus: 1, createdAt: -1 });

const OfflineServiceRecord = mongoose.model('OfflineServiceRecord', offlineServiceRecordSchema);

module.exports = OfflineServiceRecord;
