const adminService = require('../services/adminService');
const { sendSuccess } = require('../utils/apiResponse');

async function getDashboard(_req, res, next) {
  try {
    const stats = await adminService.getDashboardStats();
    return sendSuccess(res, {
      message: 'Admin dashboard statistics fetched',
      data: { stats },
    });
  } catch (err) {
    return next(err);
  }
}

async function listCustomers(req, res, next) {
  try {
    const { customers, meta } = await adminService.listCustomers(req.query);
    return sendSuccess(res, {
      message: 'Customers fetched',
      data: { customers },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function getCustomerDetail(req, res, next) {
  try {
    const data = await adminService.getCustomerDetail(req.params.id);
    return sendSuccess(res, {
      message: 'Customer detail fetched',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateCustomerStatus(req, res, next) {
  try {
    const customer = await adminService.updateCustomerStatus(
      req.user._id,
      req.params.id,
      req.body,
      req.ip
    );
    return sendSuccess(res, {
      message: 'Customer account status updated',
      data: { customer },
    });
  } catch (err) {
    return next(err);
  }
}

async function listMechanics(req, res, next) {
  try {
    const { mechanics, meta } = await adminService.listMechanics(req.query);
    return sendSuccess(res, {
      message: 'Mechanics fetched',
      data: { mechanics },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateMechanicVerification(req, res, next) {
  try {
    const mechanicProfile = await adminService.updateMechanicVerification(
      req.user._id,
      req.params.id,
      req.body,
      { io: req.app.get('io'), ipAddress: req.ip }
    );
    return sendSuccess(res, {
      message: `Mechanic verification updated to ${mechanicProfile.verificationStatus}`,
      data: { mechanicProfile },
    });
  } catch (err) {
    return next(err);
  }
}

async function listRequests(req, res, next) {
  try {
    const { requests, meta } = await adminService.listAllRequests(req.query);
    return sendSuccess(res, {
      message: 'Service requests fetched',
      data: { requests },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function listOfflineServices(req, res, next) {
  try {
    const { records, meta } = await adminService.listAllOfflineServices(req.query);
    return sendSuccess(res, {
      message: 'Offline service records fetched',
      data: { records },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function createOfflineService(req, res, next) {
  try {
    const result = await adminService.createAdminOfflineService(req.user, req.body, req.ip);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Offline service record created by admin',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function listPayments(req, res, next) {
  try {
    const { payments, meta } = await adminService.listAllPayments(req.query);
    return sendSuccess(res, {
      message: 'Payments fetched',
      data: { payments },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function listComplaints(req, res, next) {
  try {
    const { complaints, meta } = await adminService.listAllComplaints(req.query);
    return sendSuccess(res, {
      message: 'Complaints fetched',
      data: { complaints },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateComplaint(req, res, next) {
  try {
    const complaint = await adminService.updateComplaint(
      req.user._id,
      req.params.id,
      req.body,
      { io: req.app.get('io'), ipAddress: req.ip }
    );
    return sendSuccess(res, {
      message: 'Complaint updated',
      data: { complaint },
    });
  } catch (err) {
    return next(err);
  }
}

async function listActivityLogs(req, res, next) {
  try {
    const { logs, meta } = await adminService.listActivityLogs(req.query);
    return sendSuccess(res, {
      message: 'Activity logs fetched',
      data: { logs },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
  listCustomers,
  getCustomerDetail,
  updateCustomerStatus,
  listMechanics,
  updateMechanicVerification,
  listRequests,
  listOfflineServices,
  createOfflineService,
  listPayments,
  listComplaints,
  updateComplaint,
  listActivityLogs,
};
