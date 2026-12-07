const User = require('../models/User');
const { verifyAccessToken } = require('../utils/jwt');
const { AppError } = require('../utils/apiResponse');

async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication token is required', {
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication token is required', {
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      const isExpired = err.name === 'TokenExpiredError';
      throw new AppError(isExpired ? 'Access token expired' : 'Invalid access token', {
        statusCode: 401,
        code: isExpired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
      });
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      throw new AppError('User account no longer exists', {
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    }

    if (user.accountStatus === 'suspended' || user.accountStatus === 'deactivated') {
      throw new AppError(`Account is ${user.accountStatus}`, {
        statusCode: 403,
        code: 'ACCOUNT_RESTRICTED',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError('Authentication required', {
          statusCode: 401,
          code: 'UNAUTHORIZED',
        })
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to access this resource', {
          statusCode: 403,
          code: 'FORBIDDEN',
        })
      );
    }

    return next();
  };
}

module.exports = { authenticate, authorizeRoles };
