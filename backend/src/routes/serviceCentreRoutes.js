const express = require('express');
const offlineController = require('../controllers/offlineController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/emergency', authenticate, offlineController.listEmergencyCentres);

module.exports = router;
