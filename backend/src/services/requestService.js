const crypto = require('crypto');
const ServiceRequest = require('../models/ServiceRequest');
const ServiceStatusHistory = require('../models/ServiceStatusHistory');
const Vehicle = require('../models/Vehicle');
const MechanicProfile = require('../models/MechanicProfile');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const { createAndDispatchNotification } = require('./notificationService');
const { AppError } = require('../utils/apiResponse');

function generateRequestCode() {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomInt(1000, 9999);
  return `SR-${datePart}-${randomPart}`;
}

async function createServiceRequest(customerId, payload, io = null) {
  const vehicle = await Vehicle.findOne({ _id: payload.vehicleId, isActive: true });
  if (!vehicle) {
    throw new AppError('Selected vehicle was not found', {
      statusCode: 404,
      code: 'VEHICLE_NOT_FOUND',
    });
  }
  if (vehicle.customerId.toString() !== customerId.toString()) {
    throw new AppError('You can only request assistance for your own vehicle', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  if (payload.preferredMechanicId) {
    const mechProfile = await MechanicProfile.findOne({
      userId: payload.preferredMechanicId,
      verificationStatus: 'approved',
    });
    if (!mechProfile) {
      throw new AppError('Selected mechanic is not available or not verified', {
        statusCode: 400,
        code: 'MECHANIC_UNAVAILABLE',
      });
    }
  }

  const requestCode = generateRequestCode();
  const serviceRequest = await ServiceRequest.create({
    requestCode,
    customerId,
    preferredMechanicId: payload.preferredMechanicId || null,
    vehicleId: vehicle._id,
    breakdownCategory: payload.breakdownCategory,
    description: payload.description,
    customerLocation: {
      type: 'Point',
      coordinates: payload.coordinates || [0, 0],
    },
    addressText: payload.addressText,
    locationSource: payload.locationSource || 'gps',
    contactPhone: payload.contactPhone,
    additionalInstructions: payload.additionalInstructions || '',
    photos: payload.photos || [],
    isEmergency: Boolean(payload.isEmergency),
    status: 'pending',
  });

  await ServiceStatusHistory.create({
    serviceRequestId: serviceRequest._id,
    previousStatus: null,
    newStatus: 'pending',
    changedBy: customerId,
    changedByRole: 'customer',
    note: payload.isEmergency ? 'Emergency roadside request submitted' : 'Service request submitted',
    location: {
      type: 'Point',
      coordinates: payload.coordinates || [0, 0],
    },
  });

  const detail = await getServiceRequestDetail(serviceRequest._id, customerId, 'customer');

  const newRequestPayload = {
    requestId: serviceRequest._id.toString(),
    requestCode: serviceRequest.requestCode,
    breakdownCategory: serviceRequest.breakdownCategory,
    addressText: serviceRequest.addressText,
    vehicleSummary: `${vehicle.brand} ${vehicle.model}`,
    isEmergency: serviceRequest.isEmergency,
  };

  if (payload.preferredMechanicId) {
    if (io) {
      io.to(`user:${payload.preferredMechanicId.toString()}`).emit('request:new', newRequestPayload);
    }
    await createAndDispatchNotification({
      io,
      userId: payload.preferredMechanicId,
      type: 'NEW_REQUEST',
      title: serviceRequest.isEmergency ? 'Emergency Request Received' : 'New Service Request',
      body: `${vehicle.brand} ${vehicle.model} needs ${serviceRequest.breakdownCategory.replace('_', ' ')} assistance.`,
      relatedEntityType: 'service_request',
      relatedEntityId: serviceRequest._id,
    });
  } else {
    if (io) {
      io.to('mechanics:available').emit('request:new', newRequestPayload);
    }
    const onlineMechs = await MechanicProfile.find({
      verificationStatus: 'approved',
      availability: 'online',
    })
      .select('userId')
      .limit(20)
      .lean();

    await Promise.all(
      onlineMechs.map((m) =>
        createAndDispatchNotification({
          io,
          userId: m.userId,
          type: 'NEW_REQUEST',
          title: serviceRequest.isEmergency ? 'Emergency Breakdown Nearby' : 'New Roadside Request',
          body: `${vehicle.brand} ${vehicle.model} — ${serviceRequest.addressText}`,
          relatedEntityType: 'service_request',
          relatedEntityId: serviceRequest._id,
        })
      )
    );
  }

  if (io) {
    io.to('admin:monitor').emit('admin:event', {
      type: 'REQUEST_CREATED',
      entityId: serviceRequest._id.toString(),
      summary: `${serviceRequest.requestCode} created`,
      timestamp: new Date().toISOString(),
    });
  }

  return detail;
}

async function listRequests(user, { status, page = 1, limit = 20 } = {}) {
  const filter = {};
  if (user.role === 'customer') {
    filter.customerId = user._id;
  } else if (user.role === 'mechanic') {
    filter.mechanicId = user._id;
  }

  if (status) {
    filter.status = status;
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    ServiceRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('vehicleId', 'vehicleType brand model registrationNumber fuelType')
      .populate('mechanicId', 'name phone profileImage')
      .populate('customerId', 'name phone profileImage')
      .lean(),
    ServiceRequest.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
    },
  };
}

async function getServiceRequestDetail(requestId, userId, role) {
  const request = await ServiceRequest.findById(requestId)
    .populate('vehicleId', 'vehicleType brand model registrationNumber fuelType manufacturingYear image')
    .populate('mechanicId', 'name phone email profileImage')
    .populate('customerId', 'name phone email profileImage')
    .lean();

  if (!request) {
    throw new AppError('Service request not found', {
      statusCode: 404,
      code: 'REQUEST_NOT_FOUND',
    });
  }

  const isCustomerOwner = request.customerId?._id?.toString() === userId.toString();
  const isAssignedMechanic = request.mechanicId?._id?.toString() === userId.toString();
  const isPendingMechanicPreview =
    role === 'mechanic' &&
    request.status === 'pending' &&
    (!request.preferredMechanicId || request.preferredMechanicId.toString() === userId.toString());

  if (role !== 'admin' && !isCustomerOwner && !isAssignedMechanic && !isPendingMechanicPreview) {
    throw new AppError('You do not have permission to view this service request', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  let mechanicProfile = null;
  if (request.mechanicId?._id) {
    mechanicProfile = await MechanicProfile.findOne({ userId: request.mechanicId._id })
      .select('workshopName experience averageRating totalReviews specialization currentLocation')
      .lean();
  }

  const [statusHistory, payment, review] = await Promise.all([
    ServiceStatusHistory.find({ serviceRequestId: request._id })
      .sort({ createdAt: 1 })
      .lean(),
    Payment.findOne({ serviceRequestId: request._id }).lean(),
    Review.findOne({ serviceRequestId: request._id }).lean(),
  ]);

  return {
    ...request,
    mechanicProfile,
    statusHistory,
    payment: payment || null,
    review: review || null,
  };
}

async function cancelCustomerRequest(requestId, customerId, reason, io = null) {
  const request = await ServiceRequest.findById(requestId);
  if (!request) {
    throw new AppError('Service request not found', {
      statusCode: 404,
      code: 'REQUEST_NOT_FOUND',
    });
  }

  if (request.customerId.toString() !== customerId.toString()) {
    throw new AppError('You can only cancel your own service requests', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  const cancellableStatuses = ['pending', 'accepted'];
  if (!cancellableStatuses.includes(request.status)) {
    throw new AppError(
      `Cannot cancel a request that is already ${request.status.replace('_', ' ')}`,
      {
        statusCode: 409,
        code: 'CANCELLATION_NOT_ALLOWED',
      }
    );
  }

  const previousStatus = request.status;
  request.status = 'cancelled';
  request.cancelledAt = new Date();
  request.cancelledBy = customerId;
  request.cancellationReason = reason || 'Cancelled by customer';
  await request.save();

  await ServiceStatusHistory.create({
    serviceRequestId: request._id,
    previousStatus,
    newStatus: 'cancelled',
    changedBy: customerId,
    changedByRole: 'customer',
    note: request.cancellationReason,
  });

  if (io) {
    io.to(`request:${request._id.toString()}`).emit('request:status_updated', {
      requestId: request._id.toString(),
      status: 'cancelled',
      updatedAt: new Date().toISOString(),
      note: request.cancellationReason,
    });
    io.to('mechanics:available').emit('request:taken', { requestId: request._id.toString() });
  }

  if (request.mechanicId) {
    await MechanicProfile.updateOne(
      { userId: request.mechanicId, availability: 'busy' },
      { $set: { availability: 'online' } }
    );
    await createAndDispatchNotification({
      io,
      userId: request.mechanicId,
      type: 'REQUEST_CANCELLED',
      title: 'Request Cancelled',
      body: `Customer cancelled request ${request.requestCode}.`,
      relatedEntityType: 'service_request',
      relatedEntityId: request._id,
    });
  }

  return getServiceRequestDetail(request._id, customerId, 'customer');
}

const ALLOWED_MECHANIC_TRANSITIONS = {
  accepted: 'en_route',
  en_route: 'arrived',
  arrived: 'in_progress',
  in_progress: 'completed',
};

async function requireApprovedMechanic(mechanicUserId) {
  const profile = await MechanicProfile.findOne({ userId: mechanicUserId });
  if (!profile) {
    throw new AppError('Mechanic profile not found', {
      statusCode: 404,
      code: 'MECHANIC_PROFILE_NOT_FOUND',
    });
  }
  if (profile.verificationStatus !== 'approved') {
    throw new AppError('Your mechanic account must be approved by an admin before accepting jobs', {
      statusCode: 403,
      code: 'MECHANIC_NOT_VERIFIED',
    });
  }
  return profile;
}

async function acceptServiceRequest(requestId, mechanicUserId, io = null) {
  const profile = await requireApprovedMechanic(mechanicUserId);

  const hasActiveJob = await ServiceRequest.exists({
    mechanicId: mechanicUserId,
    status: { $in: ['accepted', 'en_route', 'arrived', 'in_progress'] },
  });
  if (hasActiveJob) {
    throw new AppError('Complete your current active job before accepting another request', {
      statusCode: 409,
      code: 'MECHANIC_BUSY',
    });
  }

  const now = new Date();
  const updated = await ServiceRequest.findOneAndUpdate(
    {
      _id: requestId,
      status: 'pending',
      mechanicId: null,
      $or: [{ preferredMechanicId: null }, { preferredMechanicId: mechanicUserId }],
    },
    {
      $set: {
        mechanicId: mechanicUserId,
        status: 'accepted',
        assignedAt: now,
        acceptedAt: now,
      },
    },
    { new: true }
  );

  if (!updated) {
    const existing = await ServiceRequest.findById(requestId).lean();
    if (!existing) {
      throw new AppError('Service request not found', {
        statusCode: 404,
        code: 'REQUEST_NOT_FOUND',
      });
    }
    throw new AppError('This service request is no longer available or was claimed by another mechanic', {
      statusCode: 409,
      code: 'REQUEST_ALREADY_CLAIMED',
    });
  }

  profile.availability = 'busy';
  await profile.save();

  await ServiceStatusHistory.create({
    serviceRequestId: updated._id,
    previousStatus: 'pending',
    newStatus: 'accepted',
    changedBy: mechanicUserId,
    changedByRole: 'mechanic',
    note: 'Mechanic accepted the service request',
    location: profile.currentLocation,
  });

  const detail = await getServiceRequestDetail(updated._id, mechanicUserId, 'mechanic');

  if (io) {
    const acceptedEvent = {
      requestId: updated._id.toString(),
      status: 'accepted',
      mechanic: {
        id: mechanicUserId.toString(),
        name: detail.mechanicId?.name,
        phone: detail.mechanicId?.phone,
        workshopName: detail.mechanicProfile?.workshopName,
        averageRating: detail.mechanicProfile?.averageRating,
        location: detail.mechanicProfile?.currentLocation,
      },
    };
    io.to(`user:${updated.customerId.toString()}`).emit('request:accepted', acceptedEvent);
    io.to(`request:${updated._id.toString()}`).emit('request:accepted', acceptedEvent);
    io.to(`request:${updated._id.toString()}`).emit('request:status_updated', {
      requestId: updated._id.toString(),
      status: 'accepted',
      updatedAt: now.toISOString(),
    });
    io.to('mechanics:available').emit('request:taken', { requestId: updated._id.toString() });
  }

  await createAndDispatchNotification({
    io,
    userId: updated.customerId,
    type: 'REQUEST_ACCEPTED',
    title: 'Mechanic Assigned',
    body: `${detail.mechanicId?.name || 'A mechanic'} accepted your request ${updated.requestCode}.`,
    relatedEntityType: 'service_request',
    relatedEntityId: updated._id,
  });

  return detail;
}

async function rejectServiceRequest(requestId, mechanicUserId, reason, io = null) {
  await requireApprovedMechanic(mechanicUserId);

  const request = await ServiceRequest.findById(requestId);
  if (!request) {
    throw new AppError('Service request not found', {
      statusCode: 404,
      code: 'REQUEST_NOT_FOUND',
    });
  }

  if (request.status !== 'pending' || request.mechanicId) {
    throw new AppError('Only pending unassigned requests can be rejected', {
      statusCode: 409,
      code: 'REQUEST_NOT_PENDING',
    });
  }

  const isDirectAssignment =
    request.preferredMechanicId &&
    request.preferredMechanicId.toString() === mechanicUserId.toString();

  if (isDirectAssignment) {
    request.status = 'rejected';
    await request.save();

    await ServiceStatusHistory.create({
      serviceRequestId: request._id,
      previousStatus: 'pending',
      newStatus: 'rejected',
      changedBy: mechanicUserId,
      changedByRole: 'mechanic',
      note: reason || 'Declined by selected mechanic',
    });

    if (io) {
      io.to(`user:${request.customerId.toString()}`).emit('request:status_updated', {
        requestId: request._id.toString(),
        status: 'rejected',
        updatedAt: new Date().toISOString(),
      });
    }

    await createAndDispatchNotification({
      io,
      userId: request.customerId,
      type: 'REQUEST_REJECTED',
      title: 'Request Declined',
      body: `The selected mechanic could not take request ${request.requestCode}. You can choose another nearby mechanic.`,
      relatedEntityType: 'service_request',
      relatedEntityId: request._id,
    });
  } else {
    await ServiceRequest.updateOne(
      { _id: request._id },
      { $addToSet: { rejectedBy: mechanicUserId } }
    );
  }

  return { requestId: request._id, rejected: true };
}

const STATUS_NOTIFICATION_COPY = {
  en_route: { title: 'Mechanic En Route', body: 'Your mechanic is on the way to your location.' },
  arrived: { title: 'Mechanic Arrived', body: 'Your mechanic has arrived at the breakdown location.' },
  in_progress: { title: 'Service Started', body: 'Repair work is now in progress on your vehicle.' },
  completed: { title: 'Service Completed', body: 'Your roadside service is complete. View bill and leave a review.' },
};

async function updateJobStatus(requestId, mechanicUserId, payload, io = null) {
  const profile = await requireApprovedMechanic(mechanicUserId);

  const request = await ServiceRequest.findById(requestId);
  if (!request) {
    throw new AppError('Service request not found', {
      statusCode: 404,
      code: 'REQUEST_NOT_FOUND',
    });
  }

  if (!request.mechanicId || request.mechanicId.toString() !== mechanicUserId.toString()) {
    throw new AppError('You are not assigned to this service request', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  const expectedNext = ALLOWED_MECHANIC_TRANSITIONS[request.status];
  if (expectedNext !== payload.status) {
    throw new AppError(
      `Invalid status transition from ${request.status} to ${payload.status}`,
      {
        statusCode: 409,
        code: 'INVALID_STATUS_TRANSITION',
      }
    );
  }

  const previousStatus = request.status;
  const now = new Date();
  request.status = payload.status;

  if (payload.status === 'en_route') request.enRouteAt = now;
  if (payload.status === 'arrived') request.arrivedAt = now;
  if (payload.status === 'in_progress') request.startedAt = now;

  if (payload.coordinates) {
    profile.currentLocation = {
      type: 'Point',
      coordinates: payload.coordinates,
    };
  }

  if (payload.status === 'completed') {
    request.completedAt = now;
    request.workPerformed = payload.workPerformed.trim();
    request.finalCost = payload.finalCost;
    request.paymentStatus = payload.finalCost === 0 ? 'waived' : 'pending';
    if (Array.isArray(payload.servicePhotos) && payload.servicePhotos.length > 0) {
      request.servicePhotos = payload.servicePhotos;
    }

    await Payment.findOneAndUpdate(
      { serviceRequestId: request._id },
      {
        $setOnInsert: {
          serviceRequestId: request._id,
          customerId: request.customerId,
          mechanicId: mechanicUserId,
          amount: payload.finalCost,
          paymentMethod: 'cash',
          paymentStatus: payload.finalCost === 0 ? 'waived' : 'pending',
          recordedBy: mechanicUserId,
        },
      },
      { upsert: true, new: true }
    );

    profile.completedJobsCount = (profile.completedJobsCount || 0) + 1;
    if (profile.availability === 'busy') {
      profile.availability = 'online';
    }
  }

  await Promise.all([request.save(), profile.save()]);

  await ServiceStatusHistory.create({
    serviceRequestId: request._id,
    previousStatus,
    newStatus: payload.status,
    changedBy: mechanicUserId,
    changedByRole: 'mechanic',
    note: payload.note || `Status updated to ${payload.status.replace('_', ' ')}`,
    location: payload.coordinates
      ? { type: 'Point', coordinates: payload.coordinates }
      : profile.currentLocation,
  });

  if (io) {
    const statusPayload = {
      requestId: request._id.toString(),
      status: payload.status,
      updatedAt: now.toISOString(),
      note: payload.note || '',
    };
    io.to(`request:${request._id.toString()}`).emit('request:status_updated', statusPayload);
    io.to(`user:${request.customerId.toString()}`).emit('request:status_updated', statusPayload);
  }

  const copy = STATUS_NOTIFICATION_COPY[payload.status];
  if (copy) {
    await createAndDispatchNotification({
      io,
      userId: request.customerId,
      type: 'STATUS_UPDATE',
      title: copy.title,
      body: `${copy.body} (${request.requestCode})`,
      relatedEntityType: 'service_request',
      relatedEntityId: request._id,
    });
  }

  return getServiceRequestDetail(request._id, mechanicUserId, 'mechanic');
}

module.exports = {
  createServiceRequest,
  listRequests,
  getServiceRequestDetail,
  cancelCustomerRequest,
  acceptServiceRequest,
  rejectServiceRequest,
  updateJobStatus,
};
