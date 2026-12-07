const express = require('express');
const complaintController = require('../controllers/complaintController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createComplaintSchema } = require('../validators/billingReviewValidators');

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  authorizeRoles('customer'),
  validate(createComplaintSchema),
  complaintController.createComplaint
);
router.get('/', authorizeRoles('customer'), complaintController.listComplaints);
router.get('/:id', authorizeRoles('customer', 'admin'), complaintController.getComplaint);

module.exports = router;
