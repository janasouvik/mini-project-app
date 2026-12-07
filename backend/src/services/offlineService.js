const OfflineServiceRecord = require('../models/OfflineServiceRecord');
const MechanicProfile = require('../models/MechanicProfile');
const { AppError } = require('../utils/apiResponse');

async function ensureAuthorizedOfflineCreator(user) {
  if (user.role === 'admin') {
    return;
  }
  if (user.role === 'mechanic') {
    const profile = await MechanicProfile.findOne({ userId: user._id }).lean();
    if (!profile || profile.verificationStatus !== 'approved') {
      throw new AppError('Only verified mechanics or admins can upload offline service records', {
        statusCode: 403,
        code: 'MECHANIC_NOT_VERIFIED',
      });
    }
    return;
  }
  throw new AppError('Forbidden', { statusCode: 403, code: 'FORBIDDEN' });
}

function isMatchingSnapshot(existing, payload) {
  const sameUpdatedAt =
    existing.clientUpdatedAt &&
    payload.clientUpdatedAt &&
    new Date(existing.clientUpdatedAt).getTime() === new Date(payload.clientUpdatedAt).getTime();

  return (
    sameUpdatedAt &&
    existing.charges === payload.charges &&
    existing.workPerformed === payload.workPerformed &&
    existing.paymentStatus === (payload.paymentStatus || 'pending')
  );
}

async function upsertIdempotentRecord(user, payload) {
  const clientUpdatedAt = payload.clientUpdatedAt || payload.serviceDate || new Date();
  const normalizedPayload = {
    ...payload,
    clientUpdatedAt,
    vehicleDetails: {
      ...payload.vehicleDetails,
      registrationNumber: payload.vehicleDetails.registrationNumber.replace(/[\s-]+/g, '').toUpperCase(),
    },
  };

  const existing = await OfflineServiceRecord.findOne({
    syncReference: normalizedPayload.syncReference,
  }).lean();

  if (existing) {
    if (existing.createdBy.toString() !== user._id.toString() && user.role !== 'admin') {
      return {
        syncReference: normalizedPayload.syncReference,
        status: 'CONFLICT',
        error: 'Sync reference belongs to another user',
        serverId: existing._id,
        record: existing,
      };
    }

    if (isMatchingSnapshot(existing, normalizedPayload)) {
      return {
        syncReference: normalizedPayload.syncReference,
        status: 'DUPLICATE_PREVENTED',
        duplicatePrevented: true,
        serverId: existing._id,
        record: existing,
      };
    }

    return {
      syncReference: normalizedPayload.syncReference,
      status: 'CONFLICT',
      error: 'Record was modified differently since last sync',
      serverId: existing._id,
      record: existing,
    };
  }

  const created = await OfflineServiceRecord.create({
    ...normalizedPayload,
    createdBy: user._id,
    syncedAt: new Date(),
  });

  return {
    syncReference: normalizedPayload.syncReference,
    status: 'SYNCED',
    duplicatePrevented: false,
    serverId: created._id,
    record: created.toObject(),
  };
}

async function createOfflineServiceRecord(user, payload) {
  await ensureAuthorizedOfflineCreator(user);
  const result = await upsertIdempotentRecord(user, payload);
  if (result.status === 'CONFLICT') {
    throw new AppError(result.error, {
      statusCode: 409,
      code: 'SYNC_CONFLICT',
      details: { serverId: result.serverId, syncReference: result.syncReference },
    });
  }
  return result;
}

async function listOfflineServiceRecords(user, { page = 1, limit = 30 } = {}) {
  await ensureAuthorizedOfflineCreator(user);
  const filter = user.role === 'admin' ? {} : { createdBy: user._id };
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [records, total] = await Promise.all([
    OfflineServiceRecord.find(filter)
      .sort({ serviceDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('createdBy', 'name role')
      .lean(),
    OfflineServiceRecord.countDocuments(filter),
  ]);

  return {
    records,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function syncOfflineBatch(user, records) {
  await ensureAuthorizedOfflineCreator(user);
  const results = [];
  for (const item of records) {
    try {
      const outcome = await upsertIdempotentRecord(user, item);
      results.push(outcome);
    } catch (err) {
      results.push({
        syncReference: item.syncReference,
        status: 'FAILED',
        error: err.message || 'Failed to sync record',
      });
    }
  }
  return results;
}

async function getEmergencyServiceCentres() {
  const verified = await MechanicProfile.find({
    verificationStatus: 'approved',
  })
    .populate('userId', 'name phone accountStatus')
    .limit(50)
    .lean();

  return verified
    .filter((m) => m.userId && m.userId.accountStatus === 'active')
    .map((m) => ({
      id: m.userId._id.toString(),
      name: m.userId.name,
      workshopName: m.workshopName || `${m.userId.name} Roadside Assistance`,
      phone: m.userId.phone,
      address: m.address,
      serviceArea: m.serviceArea?.city || '',
      specialization: m.specialization || [],
      coordinates: m.currentLocation?.coordinates || [0, 0],
    }));
}

module.exports = {
  createOfflineServiceRecord,
  listOfflineServiceRecords,
  syncOfflineBatch,
  getEmergencyServiceCentres,
};
