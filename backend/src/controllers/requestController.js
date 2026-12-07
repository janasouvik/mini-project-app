const requestService = require('../services/requestService');
const { sendSuccess } = require('../utils/apiResponse');

async function createRequest(req, res, next) {
  try {
    const io = req.app.get('io');
    const serviceRequest = await requestService.createServiceRequest(req.user._id, req.body, io);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Service request submitted successfully',
      data: { serviceRequest },
    });
  } catch (err) {
    return next(err);
  }
}

async function listRequests(req, res, next) {
  try {
    const { items, meta } = await requestService.listRequests(req.user, req.query);
    return sendSuccess(res, {
      message: 'Service requests fetched successfully',
      data: { requests: items },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function getRequestById(req, res, next) {
  try {
    const serviceRequest = await requestService.getServiceRequestDetail(
      req.params.id,
      req.user._id,
      req.user.role
    );
    return sendSuccess(res, {
      message: 'Service request details fetched',
      data: { serviceRequest },
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelRequest(req, res, next) {
  try {
    const io = req.app.get('io');
    const serviceRequest = await requestService.cancelCustomerRequest(
      req.params.id,
      req.user._id,
      req.body?.reason,
      io
    );
    return sendSuccess(res, {
      message: 'Service request cancelled',
      data: { serviceRequest },
    });
  } catch (err) {
    return next(err);
  }
}

async function acceptRequest(req, res, next) {
  try {
    const io = req.app.get('io');
    const serviceRequest = await requestService.acceptServiceRequest(req.params.id, req.user._id, io);
    return sendSuccess(res, {
      message: 'Service request accepted',
      data: { serviceRequest },
    });
  } catch (err) {
    return next(err);
  }
}

async function rejectRequest(req, res, next) {
  try {
    const io = req.app.get('io');
    const result = await requestService.rejectServiceRequest(
      req.params.id,
      req.user._id,
      req.body?.reason,
      io
    );
    return sendSuccess(res, {
      message: 'Service request declined',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const io = req.app.get('io');
    const serviceRequest = await requestService.updateJobStatus(
      req.params.id,
      req.user._id,
      req.body,
      io
    );
    return sendSuccess(res, {
      message: `Job status updated to ${serviceRequest.status}`,
      data: { serviceRequest },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createRequest,
  listRequests,
  getRequestById,
  cancelRequest,
  acceptRequest,
  rejectRequest,
  updateStatus,
};
