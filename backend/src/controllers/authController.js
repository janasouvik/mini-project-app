const authService = require('../services/authService');
const { sendSuccess } = require('../utils/apiResponse');

async function registerCustomer(req, res, next) {
  try {
    const result = await authService.registerCustomer(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Customer registered successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function registerMechanic(req, res, next) {
  try {
    const result = await authService.registerMechanic(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Mechanic registered successfully. Verification is pending admin approval.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login successful',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const result = await authService.refreshSession(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Session refreshed',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    await authService.logoutSession(req.user._id, req.body?.refreshToken);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logged out successfully',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    await authService.requestPasswordReset(req.body.email);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'If an account with that email exists, password reset instructions have been issued.',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Password reset successful. Please sign in with your new password.',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const userPayload = await authService.buildUserPayload(req.user);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Current user fetched',
      data: { user: userPayload },
    });
  } catch (err) {
    return next(err);
  }
}

async function registerPushToken(req, res, next) {
  try {
    await authService.registerPushToken(req.user._id, req.body.expoPushToken);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Push token registered',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    await authService.changePassword(req.user._id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Password updated successfully. Please sign in again.',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  registerCustomer,
  registerMechanic,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  me,
  registerPushToken,
  changePassword,
};
