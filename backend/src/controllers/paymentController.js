const paymentService = require('../services/paymentService');
const { sendSuccess } = require('../utils/apiResponse');

async function recordPayment(req, res, next) {
  try {
    const payment = await paymentService.recordPaymentMethod(req.user, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Payment details recorded',
      data: { payment },
    });
  } catch (err) {
    return next(err);
  }
}

async function getPayment(req, res, next) {
  try {
    const payment = await paymentService.getPaymentById(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Payment details fetched',
      data: { payment },
    });
  } catch (err) {
    return next(err);
  }
}

async function updatePaymentStatus(req, res, next) {
  try {
    const payment = await paymentService.updatePaymentStatus(
      req.user,
      req.params.id,
      req.body
    );
    return sendSuccess(res, {
      message: 'Payment status updated',
      data: { payment },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  recordPayment,
  getPayment,
  updatePaymentStatus,
};
