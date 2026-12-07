const crypto = require('crypto');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const MechanicProfile = require('../models/MechanicProfile');
const RefreshToken = require('../models/RefreshToken');
const { AppError } = require('../utils/apiResponse');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  parseDurationMs,
} = require('../utils/jwt');
const { env } = require('../config/env');

const BCRYPT_ROUNDS = 12;

async function issueSessionTokens(user, deviceInfo = '') {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + parseDurationMs(env.jwtRefreshExpiresIn || '7d'));

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    deviceInfo,
    expiresAt,
  });

  return { accessToken, refreshToken };
}

async function buildUserPayload(user) {
  const plainUser = user.toJSON();
  if (user.role === 'mechanic') {
    const mechanicProfile = await MechanicProfile.findOne({ userId: user._id }).lean();
    return { ...plainUser, mechanicProfile: mechanicProfile || null };
  }
  return plainUser;
}

async function registerCustomer(payload) {
  const existing = await User.findOne({
    $or: [{ email: payload.email }, { phone: payload.phone }],
  });
  if (existing) {
    const field = existing.email === payload.email ? 'email' : 'mobile number';
    throw new AppError(`An account with this ${field} already exists`, {
      statusCode: 409,
      code: 'ACCOUNT_EXISTS',
    });
  }

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    passwordHash,
    role: 'customer',
    accountStatus: 'active',
  });

  const tokens = await issueSessionTokens(user);
  return {
    user: await buildUserPayload(user),
    ...tokens,
  };
}

async function registerMechanic(payload) {
  const existing = await User.findOne({
    $or: [{ email: payload.email }, { phone: payload.phone }],
  });
  if (existing) {
    const field = existing.email === payload.email ? 'email' : 'mobile number';
    throw new AppError(`An account with this ${field} already exists`, {
      statusCode: 409,
      code: 'ACCOUNT_EXISTS',
    });
  }

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    passwordHash,
    profileImage: payload.profileImage || null,
    role: 'mechanic',
    accountStatus: 'active',
  });

  const coords = payload.serviceArea.coordinates || [0, 0];

  try {
    await MechanicProfile.create({
      userId: user._id,
      experience: payload.experience,
      specialization: payload.specialization,
      serviceTypes: payload.serviceTypes,
      vehicleTypes: payload.vehicleTypes,
      workshopName: payload.workshopName || '',
      address: payload.address,
      serviceArea: {
        city: payload.serviceArea.city,
        state: payload.serviceArea.state || '',
        radiusKm: payload.serviceArea.radiusKm || 15,
        center: {
          type: 'Point',
          coordinates: coords,
        },
      },
      currentLocation: {
        type: 'Point',
        coordinates: coords,
      },
      availability: 'offline',
      verificationStatus: 'pending',
      verificationDocuments: payload.verificationDocuments || [],
    });
  } catch (err) {
    await User.findByIdAndDelete(user._id);
    throw err;
  }

  const tokens = await issueSessionTokens(user);
  return {
    user: await buildUserPayload(user),
    ...tokens,
  };
}

async function loginUser({ identifier, email, phone, password, deviceInfo = '' }) {
  const lookup = (identifier || email || phone || '').trim();
  const isEmail = lookup.includes('@');

  const query = isEmail ? { email: lookup.toLowerCase() } : { phone: lookup };
  const user = await User.findOne(query).select('+passwordHash');

  if (!user) {
    throw new AppError('Invalid credentials', {
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', {
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }

  if (user.accountStatus === 'suspended' || user.accountStatus === 'deactivated') {
    throw new AppError(`Your account is currently ${user.accountStatus}`, {
      statusCode: 403,
      code: 'ACCOUNT_RESTRICTED',
    });
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueSessionTokens(user, deviceInfo);
  return {
    user: await buildUserPayload(user),
    ...tokens,
  };
}

async function refreshSession({ refreshToken, deviceInfo = '' }) {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (_err) {
    throw new AppError('Invalid or expired refresh token', {
      statusCode: 401,
      code: 'INVALID_REFRESH_TOKEN',
    });
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw new AppError('Refresh session not found', {
      statusCode: 401,
      code: 'INVALID_REFRESH_TOKEN',
    });
  }

  if (stored.revokedAt) {
    // Token reuse detected: revoke all active refresh tokens for this user
    await RefreshToken.updateMany(
      { userId: stored.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError('Refresh token has been revoked. Please sign in again.', {
      statusCode: 401,
      code: 'TOKEN_REUSE_DETECTED',
    });
  }

  if (stored.expiresAt <= new Date()) {
    throw new AppError('Refresh token expired', {
      statusCode: 401,
      code: 'REFRESH_TOKEN_EXPIRED',
    });
  }

  const user = await User.findById(decoded.sub);
  if (!user || user.accountStatus === 'suspended' || user.accountStatus === 'deactivated') {
    throw new AppError('User account unavailable', {
      statusCode: 403,
      code: 'ACCOUNT_RESTRICTED',
    });
  }

  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  const newTokenHash = hashToken(newRefreshToken);
  const expiresAt = new Date(Date.now() + parseDurationMs(env.jwtRefreshExpiresIn || '7d'));

  stored.revokedAt = new Date();
  stored.replacedByTokenHash = newTokenHash;
  await stored.save();

  await RefreshToken.create({
    userId: user._id,
    tokenHash: newTokenHash,
    deviceInfo: deviceInfo || stored.deviceInfo,
    expiresAt,
  });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
}

async function logoutSession(userId, refreshToken) {
  if (refreshToken) {
    const tokenHash = hashToken(refreshToken);
    await RefreshToken.updateOne(
      { userId, tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  } else {
    await RefreshToken.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }
}

async function requestPasswordReset(email) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  user.resetPasswordTokenHash = hashToken(rawToken);
  user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  // In production, integrate an email/SMS provider here without returning rawToken over HTTP.
  return { sent: true, rawTokenPreview: rawToken };
}

async function resetPassword({ token, password }) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new AppError('Password reset token is invalid or expired', {
      statusCode: 400,
      code: 'INVALID_RESET_TOKEN',
    });
  }

  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

async function registerPushToken(userId, expoPushToken) {
  await User.updateOne(
    { _id: userId },
    { $addToSet: { expoPushTokens: expoPushToken } }
  );
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found', { statusCode: 404, code: 'USER_NOT_FOUND' });
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('Current password is incorrect', {
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.mustRotatePassword = false;
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

module.exports = {
  registerCustomer,
  registerMechanic,
  loginUser,
  refreshSession,
  logoutSession,
  requestPasswordReset,
  resetPassword,
  buildUserPayload,
  registerPushToken,
  changePassword,
};
