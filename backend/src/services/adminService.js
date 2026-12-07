const User = require('../models/User');
const MechanicProfile = require('../models/MechanicProfile');
const Vehicle = require('../models/Vehicle');
const ServiceRequest = require('../models/ServiceRequest');
const OfflineServiceRecord = require('../models/OfflineServiceRecord');
const Payment = require('../models/Payment');
const Complaint = require('../models/Complaint');
const RefreshToken = require('../models/RefreshToken');
const AdminActivityLog = require('../models/AdminActivityLog');
const { createAndDispatchNotification } = require('./notificationService');
const { createOfflineServiceRecord } = require('./offlineService');
const { AppError } = require('../utils/apiResponse');

async function recordAdminAction({ adminId, action, targetType, targetId, details = {}, ipAddress = '' }) {
  return AdminActivityLog.create({
    adminId,
    action,
    targetType,
    targetId,
    details,
    ipAddress,
  });
}

async function getDashboardStats() {
  const [
    totalCustomers,
    totalMechanics,
    verifiedMechanics,
    pendingMechanicVerifications,
    totalRequests,
    activeRequests,
    completedRequests,
    cancelledRequests,
    offlineServiceRecords,
    totalComplaints,
    openComplaints,
  ] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    MechanicProfile.countDocuments({}),
    MechanicProfile.countDocuments({ verificationStatus: 'approved' }),
    MechanicProfile.countDocuments({ verificationStatus: 'pending' }),
    ServiceRequest.countDocuments({}),
    ServiceRequest.countDocuments({
      status: { $in: ['pending', 'accepted', 'en_route', 'arrived', 'in_progress'] },
    }),
    ServiceRequest.countDocuments({ status: 'completed' }),
    ServiceRequest.countDocuments({ status: 'cancelled' }),
    OfflineServiceRecord.countDocuments({}),
    Complaint.countDocuments({}),
    Complaint.countDocuments({ status: { $in: ['open', 'under_review'] } }),
  ]);

  return {
    totalCustomers,
    totalMechanics,
    verifiedMechanics,
    pendingMechanicVerifications,
    totalRequests,
    activeRequests,
    completedRequests,
    cancelledRequests,
    offlineServiceRecords,
    totalComplaints,
    openComplaints,
  };
}

async function listCustomers({ search = '', accountStatus = '', page = 1, limit = 25 } = {}) {
  const filter = { role: 'customer' };
  if (accountStatus) filter.accountStatus = accountStatus;
  if (search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [customers, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    User.countDocuments(filter),
  ]);

  return {
    customers,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function getCustomerDetail(customerId) {
  const customer = await User.findOne({ _id: customerId, role: 'customer' }).lean();
  if (!customer) {
    throw new AppError('Customer not found', { statusCode: 404, code: 'CUSTOMER_NOT_FOUND' });
  }

  const [vehicles, requests] = await Promise.all([
    Vehicle.find({ customerId, isActive: true }).sort({ createdAt: -1 }).lean(),
    ServiceRequest.find({ customerId })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('vehicleId', 'brand model registrationNumber')
      .populate('mechanicId', 'name phone')
      .lean(),
  ]);

  return { customer, vehicles, requests };
}

async function updateCustomerStatus(adminId, customerId, { accountStatus, reason }, ipAddress = '') {
  const customer = await User.findOne({ _id: customerId, role: 'customer' });
  if (!customer) {
    throw new AppError('Customer not found', { statusCode: 404, code: 'CUSTOMER_NOT_FOUND' });
  }

  const previousStatus = customer.accountStatus;
  customer.accountStatus = accountStatus;
  await customer.save();

  if (accountStatus === 'suspended' || accountStatus === 'deactivated') {
    await RefreshToken.updateMany(
      { userId: customer._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  await recordAdminAction({
    adminId,
    action: `CUSTOMER_STATUS_${accountStatus.toUpperCase()}`,
    targetType: 'user',
    targetId: customer._id,
    details: { previousStatus, newStatus: accountStatus, reason },
    ipAddress,
  });

  return customer.toJSON();
}

async function listMechanics({ verificationStatus = '', availability = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (verificationStatus) filter.verificationStatus = verificationStatus;
  if (availability) filter.availability = availability;

  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [mechanics, total] = await Promise.all([
    MechanicProfile.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('userId', 'name email phone profileImage accountStatus createdAt')
      .lean(),
    MechanicProfile.countDocuments(filter),
  ]);

  return {
    mechanics,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function updateMechanicVerification(
  adminId,
  mechanicProfileId,
  { verificationStatus, verificationRemarks },
  { io = null, ipAddress = '' } = {}
) {
  // Accept either MechanicProfile._id or User._id for convenience
  const profile = await MechanicProfile.findOne({
    $or: [{ _id: mechanicProfileId }, { userId: mechanicProfileId }],
  });

  if (!profile) {
    throw new AppError('Mechanic profile not found', {
      statusCode: 404,
      code: 'MECHANIC_PROFILE_NOT_FOUND',
    });
  }

  const previousStatus = profile.verificationStatus;
  profile.verificationStatus = verificationStatus;
  profile.verificationRemarks = verificationRemarks || '';
  profile.verifiedBy = adminId;
  profile.verifiedAt = new Date();

  if (verificationStatus !== 'approved') {
    profile.availability = 'offline';
  }
  await profile.save();

  const user = await User.findById(profile.userId);
  if (user) {
    if (verificationStatus === 'suspended') {
      user.accountStatus = 'suspended';
      await RefreshToken.updateMany(
        { userId: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    } else if (verificationStatus === 'approved' && user.accountStatus === 'suspended') {
      user.accountStatus = 'active';
    }
    await user.save();
  }

  await recordAdminAction({
    adminId,
    action: `MECHANIC_VERIFICATION_${verificationStatus.toUpperCase()}`,
    targetType: 'mechanic_profile',
    targetId: profile._id,
    details: { previousStatus, newStatus: verificationStatus, verificationRemarks },
    ipAddress,
  });

  await createAndDispatchNotification({
    io,
    userId: profile.userId,
    type: 'VERIFICATION_UPDATE',
    title: `Mechanic Verification: ${verificationStatus.toUpperCase()}`,
    body:
      verificationStatus === 'approved'
        ? 'Your mechanic account has been approved. You can now go online and accept requests.'
        : verificationRemarks || `Your verification status is now ${verificationStatus}.`,
    relatedEntityType: 'mechanic_profile',
    relatedEntityId: profile._id,
  });

  return MechanicProfile.findById(profile._id)
    .populate('userId', 'name email phone profileImage accountStatus')
    .lean();
}

async function listAllRequests({ status = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (status) filter.status = status;

  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [requests, total] = await Promise.all([
    ServiceRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('customerId', 'name phone')
      .populate('mechanicId', 'name phone')
      .populate('vehicleId', 'brand model registrationNumber')
      .lean(),
    ServiceRequest.countDocuments(filter),
  ]);

  return {
    requests,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function listAllOfflineServices({ paymentStatus = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (paymentStatus) filter.paymentStatus = paymentStatus;

  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [records, total] = await Promise.all([
    OfflineServiceRecord.find(filter)
      .sort({ serviceDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('createdBy', 'name role phone')
      .lean(),
    OfflineServiceRecord.countDocuments(filter),
  ]);

  return {
    records,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function createAdminOfflineService(adminUser, payload, ipAddress = '') {
  const result = await createOfflineServiceRecord(adminUser, payload);
  await recordAdminAction({
    adminId: adminUser._id,
    action: 'ADMIN_CREATE_OFFLINE_SERVICE',
    targetType: 'offline_service',
    targetId: result.serverId,
    details: { syncReference: result.syncReference, charges: payload.charges },
    ipAddress,
  });
  return result;
}

async function listAllPayments({ paymentStatus = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (paymentStatus) filter.paymentStatus = paymentStatus;

  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('serviceRequestId', 'requestCode breakdownCategory status')
      .populate('customerId', 'name phone')
      .populate('mechanicId', 'name phone')
      .lean(),
    Payment.countDocuments(filter),
  ]);

  return {
    payments,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function listAllComplaints({ status = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (status) filter.status = status;

  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [complaints, total] = await Promise.all([
    Complaint.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('customerId', 'name email phone')
      .populate('serviceRequestId', 'requestCode status')
      .populate('mechanicId', 'name phone')
      .lean(),
    Complaint.countDocuments(filter),
  ]);

  return {
    complaints,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function updateComplaint(
  adminId,
  complaintId,
  { status, adminResponse },
  { io = null, ipAddress = '' } = {}
) {
  const complaint = await Complaint.findById(complaintId);
  if (!complaint) {
    throw new AppError('Complaint not found', { statusCode: 404, code: 'COMPLAINT_NOT_FOUND' });
  }

  const previousStatus = complaint.status;
  complaint.status = status;
  if (adminResponse !== undefined) {
    complaint.adminResponse = adminResponse;
  }
  complaint.handledBy = adminId;
  if (status === 'resolved' || status === 'closed') {
    complaint.resolvedAt = complaint.resolvedAt || new Date();
  }

  await complaint.save();

  await recordAdminAction({
    adminId,
    action: `COMPLAINT_${status.toUpperCase()}`,
    targetType: 'complaint',
    targetId: complaint._id,
    details: { previousStatus, newStatus: status, adminResponse },
    ipAddress,
  });

  await createAndDispatchNotification({
    io,
    userId: complaint.customerId,
    type: 'COMPLAINT_UPDATE',
    title: `Complaint ${status.replace('_', ' ').toUpperCase()}`,
    body: adminResponse || `Your complaint "${complaint.subject}" is now ${status.replace('_', ' ')}.`,
    relatedEntityType: 'complaint',
    relatedEntityId: complaint._id,
  });

  return Complaint.findById(complaint._id)
    .populate('customerId', 'name email phone')
    .populate('serviceRequestId', 'requestCode status')
    .lean();
}

async function listActivityLogs({ page = 1, limit = 30 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [logs, total] = await Promise.all([
    AdminActivityLog.find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('adminId', 'name email')
      .lean(),
    AdminActivityLog.countDocuments({}),
  ]);

  return {
    logs,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

module.exports = {
  getDashboardStats,
  listCustomers,
  getCustomerDetail,
  updateCustomerStatus,
  listMechanics,
  updateMechanicVerification,
  listAllRequests,
  listAllOfflineServices,
  createAdminOfflineService,
  listAllPayments,
  listAllComplaints,
  updateComplaint,
  listActivityLogs,
};
