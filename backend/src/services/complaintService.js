const Complaint = require('../models/Complaint');
const ServiceRequest = require('../models/ServiceRequest');
const { AppError } = require('../utils/apiResponse');

async function createComplaint(customerId, { serviceRequestId, subject, description }) {
  let mechanicId = null;
  let validRequestId = null;

  if (serviceRequestId) {
    const request = await ServiceRequest.findById(serviceRequestId);
    if (!request) {
      throw new AppError('Referenced service request not found', {
        statusCode: 404,
        code: 'REQUEST_NOT_FOUND',
      });
    }
    if (request.customerId.toString() !== customerId.toString()) {
      throw new AppError('You can only file complaints for your own service requests', {
        statusCode: 403,
        code: 'FORBIDDEN',
      });
    }
    validRequestId = request._id;
    mechanicId = request.mechanicId || null;
  }

  return Complaint.create({
    customerId,
    serviceRequestId: validRequestId,
    mechanicId,
    subject,
    description,
    status: 'open',
  });
}

async function listCustomerComplaints(customerId, { page = 1, limit = 25 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 50);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [complaints, total] = await Promise.all([
    Complaint.find({ customerId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('serviceRequestId', 'requestCode breakdownCategory status')
      .populate('mechanicId', 'name')
      .lean(),
    Complaint.countDocuments({ customerId }),
  ]);

  return {
    complaints,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function getComplaintById(user, complaintId) {
  const complaint = await Complaint.findById(complaintId)
    .populate('customerId', 'name email phone')
    .populate('serviceRequestId', 'requestCode breakdownCategory status')
    .populate('mechanicId', 'name')
    .lean();

  if (!complaint) {
    throw new AppError('Complaint not found', {
      statusCode: 404,
      code: 'COMPLAINT_NOT_FOUND',
    });
  }

  const isOwner = complaint.customerId?._id?.toString() === user._id.toString();
  if (user.role !== 'admin' && !isOwner) {
    throw new AppError('You do not have permission to view this complaint', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  return complaint;
}

module.exports = {
  createComplaint,
  listCustomerComplaints,
  getComplaintById,
};
