const { z } = require('zod');

const createPaymentRecordSchema = z.object({
  serviceRequestId: z.string().trim().min(1, 'serviceRequestId is required'),
  paymentMethod: z.enum(['cash', 'upi', 'card_offline', 'bank_transfer', 'other']),
  transactionReference: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(300).optional().default(''),
  markAsPaid: z.boolean().optional().default(false),
});

const updatePaymentStatusSchema = z.object({
  paymentStatus: z.enum(['pending', 'recorded_paid', 'confirmed_paid', 'disputed', 'waived']),
  transactionReference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(300).optional(),
});

const createReviewSchema = z.object({
  serviceRequestId: z.string().trim().min(1, 'serviceRequestId is required'),
  rating: z.coerce.number().int().min(1, 'Minimum rating is 1').max(5, 'Maximum rating is 5'),
  comment: z.string().trim().max(1000).optional().default(''),
});

const createComplaintSchema = z.object({
  serviceRequestId: z.string().trim().nullable().optional(),
  subject: z.string().trim().min(5, 'Subject must be at least 5 characters').max(150),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
});

module.exports = {
  createPaymentRecordSchema,
  updatePaymentStatusSchema,
  createReviewSchema,
  createComplaintSchema,
};
