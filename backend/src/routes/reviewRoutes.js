const express = require('express');
const reviewController = require('../controllers/reviewController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createReviewSchema } = require('../validators/billingReviewValidators');

const router = express.Router();

router.use(authenticate);

router.post('/', authorizeRoles('customer'), validate(createReviewSchema), reviewController.createReview);

module.exports = router;
