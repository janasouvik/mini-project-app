const { sendError } = require('../utils/apiResponse');

function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    code: 'NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  if (err.name === 'ZodError') {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid request payload',
      details,
    });
  }

  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return sendError(res, {
      statusCode: 409,
      code: 'DUPLICATE_KEY',
      message: `Duplicate value for ${fields.join(', ') || 'unique field'}`,
      details: fields,
    });
  }

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, {
      statusCode: 400,
      code: 'MONGOOSE_VALIDATION_ERROR',
      message: 'Database validation failed',
      details,
    });
  }

  if (err.name === 'CastError') {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_ID',
      message: `Invalid identifier format for ${err.path}`,
    });
  }

  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = statusCode >= 500 && process.env.NODE_ENV === 'production'
    ? 'Internal server error'
    : err.message || 'Internal server error';

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[ErrorHandler]', err);
  }

  return sendError(res, {
    statusCode,
    code,
    message,
    details: err.details || null,
  });
}

module.exports = { notFoundHandler, errorHandler };
