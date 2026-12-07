const mongoose = require('mongoose');

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      default: [0, 0],
      validate: {
        validator(coords) {
          if (!Array.isArray(coords) || coords.length !== 2) return false;
          const [lng, lat] = coords;
          return lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
        },
        message: 'GeoJSON Point coordinates must be [longitude, latitude] within valid bounds',
      },
    },
  },
  { _id: false }
);

const verificationDocumentSchema = new mongoose.Schema(
  {
    docType: {
      type: String,
      required: true,
      trim: true,
    },
    fileUrl: {
      type: String,
      required: true,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const mechanicProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    experience: {
      type: Number,
      required: [true, 'Years of experience is required'],
      min: [0, 'Experience cannot be negative'],
      max: [70, 'Experience cannot exceed 70 years'],
    },
    specialization: {
      type: [String],
      required: true,
      validate: {
        validator(arr) {
          return Array.isArray(arr) && arr.length > 0;
        },
        message: 'At least one specialization is required',
      },
    },
    serviceTypes: {
      type: [String],
      default: ['roadside_repair'],
    },
    vehicleTypes: {
      type: [String],
      enum: ['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev'],
      required: true,
      validate: {
        validator(arr) {
          return Array.isArray(arr) && arr.length > 0;
        },
        message: 'At least one vehicle type must be supported',
      },
    },
    workshopName: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      required: [true, 'Workshop or base address is required'],
      trim: true,
    },
    serviceArea: {
      city: { type: String, required: true, trim: true },
      state: { type: String, trim: true, default: '' },
      radiusKm: { type: Number, default: 15, min: 1, max: 200 },
      center: {
        type: geoPointSchema,
        default: () => ({ type: 'Point', coordinates: [0, 0] }),
      },
    },
    currentLocation: {
      type: geoPointSchema,
      default: () => ({ type: 'Point', coordinates: [0, 0] }),
    },
    availability: {
      type: String,
      enum: ['online', 'offline', 'busy'],
      default: 'offline',
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending',
    },
    verificationDocuments: {
      type: [verificationDocumentSchema],
      default: [],
    },
    verificationRemarks: {
      type: String,
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    completedJobsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

mechanicProfileSchema.index({ currentLocation: '2dsphere' });
mechanicProfileSchema.index({ 'serviceArea.center': '2dsphere' });
mechanicProfileSchema.index({ verificationStatus: 1, availability: 1 });
mechanicProfileSchema.index({ specialization: 1 });
mechanicProfileSchema.index({ vehicleTypes: 1 });

const MechanicProfile = mongoose.model('MechanicProfile', mechanicProfileSchema);

module.exports = MechanicProfile;
