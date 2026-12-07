const { z } = require('zod');

const updateCustomerStatusSchema = z.object({
  accountStatus: z.enum(['active', 'suspended', 'deactivated']),
  reason: z.string().trim().max(300).optional().default(''),
});

const updateMechanicVerificationSchema = z.object({
  verificationStatus: z.enum(['approved', 'rejected', 'suspended', 'pending']),
  verificationRemarks: z.string().trim().max(500).optional().default(''),
});

const updateComplaintAdminSchema = z.object({
  status: z.enum(['open', 'under_review', 'resolved', 'closed']),
  adminResponse: z.string().trim().max(1500).optional().default(''),
});

module.exports = {
  updateCustomerStatusSchema,
  updateMechanicVerificationSchema,
  updateComplaintAdminSchema,
};
