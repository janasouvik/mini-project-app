const { z } = require('zod');

const updateCustomerProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Valid mobile number is required')
    .optional(),
  profileImage: z.string().trim().nullable().optional(),
});

const createVehicleSchema = z.object({
  vehicleType: z.enum(['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev']),
  brand: z.string().trim().min(1, 'Brand is required').max(60),
  model: z.string().trim().min(1, 'Model is required').max(60),
  registrationNumber: z
    .string()
    .trim()
    .min(4, 'Registration number is too short')
    .max(20, 'Registration number is too long'),
  fuelType: z.enum(['petrol', 'diesel', 'electric', 'hybrid', 'cng', 'lpg']),
  manufacturingYear: z.coerce
    .number()
    .int()
    .min(1950, 'Year must be 1950 or later')
    .max(new Date().getFullYear() + 1, 'Invalid manufacturing year'),
  image: z.string().trim().nullable().optional(),
});

const updateVehicleSchema = createVehicleSchema.partial();

const createRequestSchema = z.object({
  vehicleId: z.string().trim().min(1, 'Vehicle is required'),
  breakdownCategory: z.enum([
    'engine_problem',
    'battery_failure',
    'flat_tyre',
    'brake_problem',
    'fuel_issue',
    'electrical_problem',
    'overheating',
    'accident_assistance',
    'other',
  ]),
  description: z
    .string()
    .trim()
    .min(5, 'Please describe the issue (min 5 characters)')
    .max(1000),
  coordinates: z
    .tuple([z.coerce.number().min(-180).max(180), z.coerce.number().min(-90).max(90)])
    .optional()
    .default([0, 0]),
  addressText: z.string().trim().min(3, 'Breakdown location is required').max(300),
  locationSource: z.enum(['gps', 'manual']).optional().default('gps'),
  contactPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Valid contact number is required'),
  additionalInstructions: z.string().trim().max(500).optional().default(''),
  photos: z.array(z.string().trim()).max(5).optional().default([]),
  preferredMechanicId: z.string().trim().nullable().optional(),
  isEmergency: z.boolean().optional().default(false),
});

const cancelRequestSchema = z.object({
  reason: z.string().trim().max(300).optional().default('Cancelled by customer'),
});

module.exports = {
  updateCustomerProfileSchema,
  createVehicleSchema,
  updateVehicleSchema,
  createRequestSchema,
  cancelRequestSchema,
};
