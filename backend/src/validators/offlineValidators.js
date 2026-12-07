const { z } = require('zod');

const offlineServiceRecordSchema = z.object({
  customerName: z.string().trim().min(2, 'Customer name is required').max(100),
  customerPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Valid customer phone number is required'),
  customerConsent: z.literal(true, {
    errorMap: () => ({ message: 'Explicit customer consent is required' }),
  }),
  vehicleDetails: z.object({
    vehicleType: z.enum(['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev']),
    brand: z.string().trim().min(1).max(60),
    model: z.string().trim().min(1).max(60),
    registrationNumber: z.string().trim().min(3).max(20),
    fuelType: z
      .enum(['petrol', 'diesel', 'electric', 'hybrid', 'cng', 'lpg'])
      .optional()
      .default('petrol'),
  }),
  serviceLocation: z.object({
    addressText: z.string().trim().min(3, 'Service location is required').max(300),
    coordinates: z
      .tuple([z.coerce.number().min(-180).max(180), z.coerce.number().min(-90).max(90)])
      .optional()
      .default([0, 0]),
  }),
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
  workPerformed: z.string().trim().min(3, 'Describe work performed').max(1500),
  serviceDate: z.coerce.date(),
  charges: z.coerce.number().min(0),
  paymentStatus: z
    .enum(['unpaid', 'pending', 'paid_cash', 'paid_upi', 'paid_other'])
    .optional()
    .default('pending'),
  photos: z.array(z.string().trim()).max(5).optional().default([]),
  syncReference: z.string().trim().min(8, 'syncReference UUID is required').max(100),
  clientUpdatedAt: z.coerce.date().optional(),
});

const syncOfflineBatchSchema = z.object({
  records: z.array(offlineServiceRecordSchema).min(1).max(50),
});

module.exports = {
  offlineServiceRecordSchema,
  syncOfflineBatchSchema,
};
