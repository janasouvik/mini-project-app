const complaintService = require('../services/complaintService');
const { sendSuccess } = require('../utils/apiResponse');

async function createComplaint(req, res, next) {
  try {
    const complaint = await complaintService.createComplaint(req.user._id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Complaint submitted successfully',
      data: { complaint },
    });
  } catch (err) {
    return next(err);
  }
}

async function listComplaints(req, res, next) {
  try {
    const { complaints, meta } = await complaintService.listCustomerComplaints(
      req.user._id,
      req.query
    );
    return sendSuccess(res, {
      message: 'Complaints fetched',
      data: { complaints },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function getComplaint(req, res, next) {
  try {
    const complaint = await complaintService.getComplaintById(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Complaint details fetched',
      data: { complaint },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createComplaint,
  listComplaints,
  getComplaint,
};
