const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const mechanicController = require('../controllers/mechanicController');
const reviewController = require('../controllers/reviewController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { mechanicRegisterSchema } = require('../validators/authValidators');
const {
  updateMechanicProfileSchema,
  updateAvailabilitySchema,
  nearbyMechanicsQuerySchema,
  updateLocationSchema,
} = require('../validators/mechanicValidators');

const router = express.Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 100 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'AUTH_RATE_LIMIT',
      message: 'Too many registration attempts. Please try again later.',
    },
  },
});

router.post('/register', registerLimiter, validate(mechanicRegisterSchema), authController.registerMechanic);

router.get('/profile', authenticate, authorizeRoles('mechanic'), mechanicController.getProfile);
router.patch(
  '/profile',
  authenticate,
  authorizeRoles('mechanic'),
  validate(updateMechanicProfileSchema),
  mechanicController.updateProfile
);
router.patch(
  '/availability',
  authenticate,
  authorizeRoles('mechanic'),
  validate(updateAvailabilitySchema),
  mechanicController.updateAvailability
);
router.patch(
  '/location',
  authenticate,
  authorizeRoles('mechanic'),
  validate(updateLocationSchema),
  mechanicController.updateLocation
);
router.get('/requests', authenticate, authorizeRoles('mechanic'), mechanicController.getRequests);

router.get(
  '/nearby',
  authenticate,
  authorizeRoles('customer', 'admin'),
  validate(nearbyMechanicsQuerySchema, 'query'),
  mechanicController.getNearbyMechanics
);

router.get('/:id/reviews', authenticate, reviewController.listMechanicReviews);
router.get('/:id', authenticate, mechanicController.getMechanicById);

module.exports = router;
