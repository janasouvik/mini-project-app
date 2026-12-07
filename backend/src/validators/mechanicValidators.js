const { z } = require('zod');

const vehicleTypeEnum = z.enum(['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev']);

const updateMechanicProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Valid mobile number is required')
    .optional(),
  profileImage: z.string().trim().nullable().optional(),
  experience: z.coerce.number().min(0).max(70).optional(),
  specialization: z.array(z.string().trim().min(1)).min(1).optional(),
  serviceTypes: z.array(z.string().trim().min(1)).min(1).optional(),
  vehicleTypes: z.array(vehicleTypeEnum).min(1).optional(),
  workshopName: z.string().trim().max(120).optional(),
  address: z.string().trim().min(5).max(300).optional(),
  serviceArea: z
    .object({
      city: z.string().trim().min(2),
      state: z.string().trim().optional().default(''),
      radiusKm: z.coerce.number().min(1).max(200).optional().default(15),
      coordinates: z
        .tuple([z.coerce.number().min(-180).max(180), z.coerce.number().min(-90).max(90)])
        .optional(),
    })
    .optional(),
  verificationDocuments: z
    .array(
      z.object({
        docType: z.string().trim().min(2),
        fileUrl: z.string().trim().min(1),
        notes: z.string().trim().optional().default(''),
      })
    )
    .optional(),
});

const updateAvailabilitySchema = z.object({
  availability: z.enum(['online', 'offline']),
  coordinates: z
    .tuple([z.coerce.number().min(-180).max(180), z.coerce.number().min(-90).max(90)])
    .optional(),
});

const updateJobStatusSchema = z
  .object({
    status: z.enum(['en_route', 'arrived', 'in_progress', 'completed']),
    note: z.string().trim().max(300).optional().default(''),
    coordinates: z
      .tuple([z.coerce.number().min(-180).max(180), z.coerce.number().min(-90).max(90)])
      .optional(),
    workPerformed: z.string().trim().max(1500).optional(),
    finalCost: z.coerce.number().min(0).optional(),
    servicePhotos: z.array(z.string().trim()).max(5).optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'completed') {
        return (
          typeof data.workPerformed === 'string' &&
          data.workPerformed.trim().length >= 3 &&
          typeof data.finalCost === 'number' &&
          data.finalCost >= 0
        );
      }
      return true;
    },
    {
      message: 'Completing a job requires workPerformed (min 3 chars) and a valid finalCost',
      path: ['workPerformed'],
    }
  );

const rejectRequestSchema = z.object({
  reason: z.string().trim().max(300).optional().default('Declined by mechanic'),
});

const nearbyMechanicsQuerySchema = z.object({
  lat: z.coerce.number().min(-90, 'Latitude must be between -90 and 90').max(90),
  lng: z.coerce.number().min(-180, 'Longitude must be between -180 and 180'),
  radiusKm: z.coerce.number().min(1).max(200).optional().default(25),
  category: z.string().trim().optional(),
  vehicleType: vehicleTypeEnum.optional(),
  onlyOnline: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => v === true || v === 'true'),
  limit: z.coerce.number().int().min(1).max(50).optional().default(25),
});

const updateLocationSchema = z.object({
  coordinates: z.tuple([
    z.coerce.number().min(-180).max(180),
    z.coerce.number().min(-90).max(90),
  ]),
});

module.exports = {
  updateMechanicProfileSchema,
  updateAvailabilitySchema,
  updateJobStatusSchema,
  rejectRequestSchema,
  nearbyMechanicsQuerySchema,
  updateLocationSchema,
};
