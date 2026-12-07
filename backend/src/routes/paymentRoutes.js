const express = require('express');
const paymentController = require('../controllers/paymentController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createPaymentRecordSchema,
  updatePaymentStatusSchema,
} = require('../validators/billingReviewValidators');

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  authorizeRoles('customer', 'mechanic', 'admin'),
  validate(createPaymentRecordSchema),
  paymentController.recordPayment
);
router.get('/:id', paymentController.getPayment);
router.patch(
  '/:id/status',
  authorizeRoles('mechanic', 'admin'),
  validate(updatePaymentStatusSchema),
  paymentController.updatePaymentStatus
);

module.exports = router;
