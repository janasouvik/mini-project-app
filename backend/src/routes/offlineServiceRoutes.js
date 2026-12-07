const express = require('express');
const offlineController = require('../controllers/offlineController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  offlineServiceRecordSchema,
  syncOfflineBatchSchema,
} = require('../validators/offlineValidators');

const router = express.Router();

router.use(authenticate, authorizeRoles('mechanic', 'admin'));

router.post('/', validate(offlineServiceRecordSchema), offlineController.createOfflineRecord);
router.get('/', offlineController.listOfflineRecords);
router.post('/sync', validate(syncOfflineBatchSchema), offlineController.syncBatch);

module.exports = router;
