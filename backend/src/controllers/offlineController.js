const offlineService = require('../services/offlineService');
const { sendSuccess } = require('../utils/apiResponse');

async function createOfflineRecord(req, res, next) {
  try {
    const result = await offlineService.createOfflineServiceRecord(req.user, req.body);
    return sendSuccess(res, {
      statusCode: result.duplicatePrevented ? 200 : 201,
      message: result.duplicatePrevented
        ? 'Offline service record already synced'
        : 'Offline service record saved',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function listOfflineRecords(req, res, next) {
  try {
    const { records, meta } = await offlineService.listOfflineServiceRecords(req.user, req.query);
    return sendSuccess(res, {
      message: 'Offline service records fetched',
      data: { records },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function syncBatch(req, res, next) {
  try {
    const results = await offlineService.syncOfflineBatch(req.user, req.body.records);
    return sendSuccess(res, {
      message: 'Offline sync batch processed',
      data: { results },
    });
  } catch (err) {
    return next(err);
  }
}

async function listEmergencyCentres(_req, res, next) {
  try {
    const serviceCentres = await offlineService.getEmergencyServiceCentres();
    return sendSuccess(res, {
      message: 'Emergency service centres fetched',
      data: { serviceCentres },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createOfflineRecord,
  listOfflineRecords,
  syncBatch,
  listEmergencyCentres,
};
