const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

function getAccessSecret() {
  const secret = env.jwtAccessSecret || process.env.JWT_ACCESS_SECRET;
  if (secret) return secret;
  if (env.nodeEnv === 'test' || process.env.NODE_ENV === 'test') {
    return 'test-only-ephemeral-access-secret';
  }
  throw new Error('JWT_ACCESS_SECRET is not configured');
}

function getRefreshSecret() {
  const secret = env.jwtRefreshSecret || process.env.JWT_REFRESH_SECRET;
  if (secret) return secret;
  if (env.nodeEnv === 'test' || process.env.NODE_ENV === 'test') {
    return 'test-only-ephemeral-refresh-secret';
  }
  throw new Error('JWT_REFRESH_SECRET is not configured');
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      accountStatus: user.accountStatus,
    },
    getAccessSecret(),
    { expiresIn: env.jwtAccessExpiresIn || '15m' }
  );
}

function signRefreshToken(user) {
  const jti = crypto.randomUUID();
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      jti,
    },
    getRefreshSecret(),
    { expiresIn: env.jwtRefreshExpiresIn || '7d' }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, getAccessSecret());
}

function verifyRefreshToken(token) {
  return jwt.verify(token, getRefreshSecret());
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function parseDurationMs(durationStr) {
  const match = /^(\d+)([smhd])$/.exec(durationStr || '7d');
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const value = parseInt(match[1], 10);
  const unit = match[2];
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[unit];
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
  parseDurationMs,
};
