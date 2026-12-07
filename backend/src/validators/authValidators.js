const { z } = require('zod');

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,15}$/, 'Valid mobile number (10-15 digits) is required');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters');

const vehicleTypeEnum = z.enum(['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev']);

const customerRegisterSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email address is required').toLowerCase(),
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    role: z.string().optional(),
  })
  .refine((data) => !data.role || data.role === 'customer', {
    message: 'Public customer registration cannot assign privileged roles',
    path: ['role'],
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const mechanicRegisterSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email address is required').toLowerCase(),
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    profileImage: z.string().trim().optional().nullable(),
    address: z.string().trim().min(5, 'Address is required'),
    serviceArea: z.object({
      city: z.string().trim().min(2, 'Service city is required'),
      state: z.string().trim().optional().default(''),
      radiusKm: z.coerce.number().min(1).max(200).optional().default(15),
      coordinates: z
        .tuple([z.coerce.number().min(-180).max(180), z.coerce.number().min(-90).max(90)])
        .optional()
        .default([0, 0]),
    }),
    experience: z.coerce.number().min(0, 'Experience cannot be negative').max(70),
    specialization: z.array(z.string().trim().min(1)).min(1, 'Select at least one specialization'),
    workshopName: z.string().trim().optional().default(''),
    serviceTypes: z.array(z.string().trim().min(1)).optional().default(['roadside_repair']),
    vehicleTypes: z.array(vehicleTypeEnum).min(1, 'Select at least one supported vehicle type'),
    verificationDocuments: z
      .array(
        z.object({
          docType: z.string().trim().min(2),
          fileUrl: z.string().trim().min(1),
          notes: z.string().trim().optional().default(''),
        })
      )
      .optional()
      .default([]),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z
  .object({
    identifier: z.string().trim().min(3).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    phone: z.string().trim().optional(),
    password: z.string().min(1, 'Password is required'),
    deviceInfo: z.string().trim().optional().default(''),
  })
  .refine((data) => Boolean(data.identifier || data.email || data.phone), {
    message: 'Email or mobile number is required',
    path: ['identifier'],
  });

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
  deviceInfo: z.string().trim().optional().default(''),
});

const logoutSchema = z.object({
  refreshToken: z.string().optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
});

const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Valid reset token is required'),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const pushTokenSchema = z.object({
  expoPushToken: z.string().trim().min(10, 'Valid push token is required'),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

module.exports = {
  customerRegisterSchema,
  mechanicRegisterSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  pushTokenSchema,
  changePasswordSchema,
};
