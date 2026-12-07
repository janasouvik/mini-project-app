const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    vehicleType: {
      type: String,
      enum: ['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev'],
      required: [true, 'Vehicle type is required'],
    },
    brand: {
      type: String,
      required: [true, 'Vehicle brand is required'],
      trim: true,
      maxlength: 60,
    },
    model: {
      type: String,
      required: [true, 'Vehicle model is required'],
      trim: true,
      maxlength: 60,
    },
    registrationNumber: {
      type: String,
      required: [true, 'Registration number is required'],
      uppercase: true,
      trim: true,
      set: (val) => (typeof val === 'string' ? val.replace(/[\s-]+/g, '').toUpperCase() : val),
      minlength: [4, 'Registration number is too short'],
      maxlength: [20, 'Registration number is too long'],
    },
    fuelType: {
      type: String,
      enum: ['petrol', 'diesel', 'electric', 'hybrid', 'cng', 'lpg'],
      required: [true, 'Fuel type is required'],
    },
    manufacturingYear: {
      type: Number,
      required: [true, 'Manufacturing year is required'],
      min: [1950, 'Manufacturing year must be 1950 or later'],
      max: [new Date().getFullYear() + 1, 'Invalid manufacturing year'],
    },
    image: {
      type: String,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

vehicleSchema.index(
  { customerId: 1, registrationNumber: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);
vehicleSchema.index({ customerId: 1, isActive: 1 });

const Vehicle = mongoose.model('Vehicle', vehicleSchema);

module.exports = Vehicle;
