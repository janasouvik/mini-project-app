const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { updateCustomerProfileSchema } = require('../validators/customerValidators');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const ServiceRequest = require('../models/ServiceRequest');
const { AppError, sendSuccess } = require('../utils/apiResponse');

const router = express.Router();

router.use(authenticate, authorizeRoles('customer'));

router.get('/profile', async (req, res, next) => {
  try {
    const [vehicleCount, activeRequest, totalRequests] = await Promise.all([
      Vehicle.countDocuments({ customerId: req.user._id, isActive: true }),
      ServiceRequest.findOne({
        customerId: req.user._id,
        status: { $in: ['pending', 'accepted', 'en_route', 'arrived', 'in_progress'] },
      })
        .sort({ createdAt: -1 })
        .populate('vehicleId', 'brand model registrationNumber vehicleType')
        .populate('mechanicId', 'name phone profileImage')
        .lean(),
      ServiceRequest.countDocuments({ customerId: req.user._id }),
    ]);

    return sendSuccess(res, {
      message: 'Customer profile fetched',
      data: {
        user: req.user.toJSON(),
        summary: {
          vehicleCount,
          totalRequests,
          activeRequest,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/profile', validate(updateCustomerProfileSchema), async (req, res, next) => {
  try {
    if (req.body.phone) {
      const existing = await User.findOne({
        _id: { $ne: req.user._id },
        phone: req.body.phone,
      });
      if (existing) {
        throw new AppError('This mobile number is already linked to another account', {
          statusCode: 409,
          code: 'PHONE_EXISTS',
        });
      }
      req.user.phone = req.body.phone;
    }

    if (req.body.name !== undefined) {
      req.user.name = req.body.name;
    }
    if (req.body.profileImage !== undefined) {
      req.user.profileImage = req.body.profileImage;
    }

    await req.user.save();
    return sendSuccess(res, {
      message: 'Profile updated successfully',
      data: { user: req.user.toJSON() },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
