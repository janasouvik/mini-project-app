const Payment = require('../models/Payment');
const ServiceRequest = require('../models/ServiceRequest');
const { AppError } = require('../utils/apiResponse');

async function recordPaymentMethod(user, payload) {
  const request = await ServiceRequest.findById(payload.serviceRequestId);
  if (!request) {
    throw new AppError('Service request not found', {
      statusCode: 404,
      code: 'REQUEST_NOT_FOUND',
    });
  }

  const isCustomer = request.customerId.toString() === user._id.toString();
  const isMechanic = request.mechanicId && request.mechanicId.toString() === user._id.toString();
  if (!isCustomer && !isMechanic && user.role !== 'admin') {
    throw new AppError('You do not have permission to record payment for this request', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  if (request.status !== 'completed') {
    throw new AppError('Payments can only be recorded after the service is completed', {
      statusCode: 409,
      code: 'SERVICE_NOT_COMPLETED',
    });
  }

  const amount = request.finalCost ?? 0;
  let nextPaymentStatus = amount === 0 ? 'waived' : 'pending';
  if (amount > 0 && payload.markAsPaid) {
    // Selecting a method with markAsPaid sets recorded_paid (or confirmed_paid if mechanic/admin confirms)
    nextPaymentStatus = isMechanic || user.role === 'admin' ? 'confirmed_paid' : 'recorded_paid';
  }

  const payment = await Payment.findOneAndUpdate(
    { serviceRequestId: request._id },
    {
      $set: {
        customerId: request.customerId,
        mechanicId: request.mechanicId,
        amount,
        paymentMethod: payload.paymentMethod,
        paymentStatus: nextPaymentStatus,
        transactionReference: payload.transactionReference || '',
        notes: payload.notes || '',
        recordedBy: user._id,
        paidAt: nextPaymentStatus === 'confirmed_paid' || nextPaymentStatus === 'recorded_paid' ? new Date() : null,
      },
    },
    { upsert: true, new: true }
  );

  request.paymentStatus =
    nextPaymentStatus === 'confirmed_paid' || nextPaymentStatus === 'recorded_paid'
      ? 'paid'
      : nextPaymentStatus === 'waived'
        ? 'waived'
        : 'pending';
  await request.save();

  return payment;
}

async function getPaymentById(user, paymentId) {
  const payment = await Payment.findById(paymentId)
    .populate('serviceRequestId', 'requestCode breakdownCategory workPerformed finalCost status completedAt')
    .populate('customerId', 'name phone')
    .populate('mechanicId', 'name phone')
    .lean();

  if (!payment) {
    throw new AppError('Payment record not found', {
      statusCode: 404,
      code: 'PAYMENT_NOT_FOUND',
    });
  }

  const isCustomer = payment.customerId?._id?.toString() === user._id.toString();
  const isMechanic = payment.mechanicId?._id?.toString() === user._id.toString();
  if (user.role !== 'admin' && !isCustomer && !isMechanic) {
    throw new AppError('You do not have permission to view this payment record', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  return payment;
}

async function updatePaymentStatus(user, paymentId, payload) {
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw new AppError('Payment record not found', {
      statusCode: 404,
      code: 'PAYMENT_NOT_FOUND',
    });
  }

  const isAssignedMechanic = payment.mechanicId.toString() === user._id.toString();
  if (user.role !== 'admin' && !isAssignedMechanic) {
    throw new AppError('Only the assigned mechanic or an administrator can update payment status', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  payment.paymentStatus = payload.paymentStatus;
  if (payload.transactionReference !== undefined) {
    payment.transactionReference = payload.transactionReference;
  }
  if (payload.notes !== undefined) {
    payment.notes = payload.notes;
  }
  if (payload.paymentStatus === 'confirmed_paid' || payload.paymentStatus === 'recorded_paid') {
    payment.paidAt = payment.paidAt || new Date();
  }
  await payment.save();

  const requestPaymentStatus =
    payload.paymentStatus === 'confirmed_paid' || payload.paymentStatus === 'recorded_paid'
      ? 'paid'
      : payload.paymentStatus === 'waived'
        ? 'waived'
        : 'pending';

  await ServiceRequest.updateOne(
    { _id: payment.serviceRequestId },
    { $set: { paymentStatus: requestPaymentStatus } }
  );

  return getPaymentById(user, payment._id);
}

module.exports = {
  recordPaymentMethod,
  getPaymentById,
  updatePaymentStatus,
};
