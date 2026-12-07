const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  updateCustomerStatusSchema,
  updateMechanicVerificationSchema,
  updateComplaintAdminSchema,
} = require('../validators/adminValidators');
const { offlineServiceRecordSchema } = require('../validators/offlineValidators');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard', adminController.getDashboard);
router.get('/customers', adminController.listCustomers);
router.get('/customers/:id', adminController.getCustomerDetail);
router.patch(
  '/customers/:id/status',
  validate(updateCustomerStatusSchema),
  adminController.updateCustomerStatus
);

router.get('/mechanics', adminController.listMechanics);
router.patch(
  '/mechanics/:id/verification',
  validate(updateMechanicVerificationSchema),
  adminController.updateMechanicVerification
);

router.get('/requests', adminController.listRequests);
router.get('/offline-services', adminController.listOfflineServices);
router.post(
  '/offline-services',
  validate(offlineServiceRecordSchema),
  adminController.createOfflineService
);
router.get('/payments', adminController.listPayments);
router.get('/complaints', adminController.listComplaints);
router.patch(
  '/complaints/:id',
  validate(updateComplaintAdminSchema),
  adminController.updateComplaint
);
router.get('/activity-logs', adminController.listActivityLogs);

module.exports = router;
