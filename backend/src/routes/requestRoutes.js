const express = require('express');
const requestController = require('../controllers/requestController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createRequestSchema, cancelRequestSchema } = require('../validators/customerValidators');
const { updateJobStatusSchema, rejectRequestSchema } = require('../validators/mechanicValidators');

const router = express.Router();

router.use(authenticate);

router.post('/', authorizeRoles('customer'), validate(createRequestSchema), requestController.createRequest);
router.get('/', authorizeRoles('customer', 'mechanic', 'admin'), requestController.listRequests);
router.get('/:id', authorizeRoles('customer', 'mechanic', 'admin'), requestController.getRequestById);
router.patch(
  '/:id/accept',
  authorizeRoles('mechanic'),
  requestController.acceptRequest
);
router.patch(
  '/:id/reject',
  authorizeRoles('mechanic'),
  validate(rejectRequestSchema),
  requestController.rejectRequest
);
router.patch(
  '/:id/status',
  authorizeRoles('mechanic'),
  validate(updateJobStatusSchema),
  requestController.updateStatus
);
router.patch(
  '/:id/cancel',
  authorizeRoles('customer'),
  validate(cancelRequestSchema),
  requestController.cancelRequest
);

module.exports = router;
