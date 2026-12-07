const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const MechanicProfile = require('../src/models/MechanicProfile');
const RefreshToken = require('../src/models/RefreshToken');
const { requestPasswordReset } = require('../src/services/authService');

function getTestMongoUri() {
  const baseUri = process.env.MONGODB_URI;
  if (!baseUri) {
    throw new Error('MONGODB_URI is required in backend/.env to run auth integration tests');
  }
  const url = new URL(baseUri);
  url.pathname = '/srm_test';
  return url.toString();
}

const app = createApp();

test.before(async () => {
  await connectDB(getTestMongoUri());
  await MechanicProfile.syncIndexes();
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
});

test.after(async () => {
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
  await disconnectDB();
});

test('Auth & RBAC suite', async (t) => {
  let customerAccessToken;
  let customerRefreshToken;
  let mechanicAccessToken;

  await t.test('rejects invalid customer registration and role escalation', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Evil Admin',
      email: 'evil@example.com',
      phone: '+919876543210',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      role: 'admin',
    });

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  await t.test('registers a valid customer and returns access + refresh tokens', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Ravi Kumar',
      email: 'ravi.customer@example.com',
      phone: '+919876543211',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'customer');
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.ok(res.body.data.accessToken);
    assert.ok(res.body.data.refreshToken);

    customerAccessToken = res.body.data.accessToken;
    customerRefreshToken = res.body.data.refreshToken;
  });

  await t.test('rejects duplicate customer email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Ravi Duplicate',
      email: 'ravi.customer@example.com',
      phone: '+919876543299',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'ACCOUNT_EXISTS');
  });

  await t.test('registers a mechanic with pending verification status', async () => {
    const res = await request(app).post('/api/mechanics/register').send({
      name: 'Suresh Mechanic',
      email: 'suresh.mech@example.com',
      phone: '+919876543212',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: '42 Highway Service Road, Bengaluru',
      serviceArea: {
        city: 'Bengaluru',
        state: 'Karnataka',
        radiusKm: 20,
        coordinates: [77.5946, 12.9716],
      },
      experience: 6,
      specialization: ['engine_problem', 'battery_failure'],
      workshopName: 'Suresh Auto Care',
      serviceTypes: ['roadside_repair', 'battery_jump'],
      vehicleTypes: ['car', 'suv'],
      verificationDocuments: [
        { docType: 'government_id', fileUrl: 'https://example.com/docs/id.pdf' },
      ],
    });

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.data.user.role, 'mechanic');
    assert.equal(res.body.data.user.mechanicProfile.verificationStatus, 'pending');
    assert.equal(res.body.data.user.mechanicProfile.availability, 'offline');
    mechanicAccessToken = res.body.data.accessToken;
  });

  await t.test('rejects incorrect password on login', async () => {
    const res = await request(app).post('/api/auth/login').send({
      identifier: 'ravi.customer@example.com',
      password: 'WrongPassword!',
    });

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
  });

  await t.test('logs in customer via mobile number', async () => {
    const res = await request(app).post('/api/auth/login').send({
      identifier: '+919876543211',
      password: 'Password123!',
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.user.email, 'ravi.customer@example.com');
  });

  await t.test('rejects unauthenticated and expired token requests', async () => {
    const noAuth = await request(app).get('/api/auth/me');
    assert.equal(noAuth.statusCode, 401);

    const expiredToken = jwt.sign(
      { sub: '000000000000000000000001', role: 'customer' },
      process.env.JWT_ACCESS_SECRET || 'test-access-secret',
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    assert.equal(expiredRes.statusCode, 401);
    assert.equal(expiredRes.body.error.code, 'TOKEN_EXPIRED');
  });

  await t.test('enforces RBAC between customer and mechanic routes', async () => {
    const custOk = await request(app)
      .get('/api/customers/profile')
      .set('Authorization', `Bearer ${customerAccessToken}`);
    assert.equal(custOk.statusCode, 200);

    const custBlocked = await request(app)
      .get('/api/mechanics/profile')
      .set('Authorization', `Bearer ${customerAccessToken}`);
    assert.equal(custBlocked.statusCode, 403);
    assert.equal(custBlocked.body.error.code, 'FORBIDDEN');

    const mechOk = await request(app)
      .get('/api/mechanics/profile')
      .set('Authorization', `Bearer ${mechanicAccessToken}`);
    assert.equal(mechOk.statusCode, 200);
    assert.equal(mechOk.body.data.mechanicProfile.verificationStatus, 'pending');

    const mechBlocked = await request(app)
      .get('/api/customers/profile')
      .set('Authorization', `Bearer ${mechanicAccessToken}`);
    assert.equal(mechBlocked.statusCode, 403);
  });

  await t.test('rotates refresh tokens and revokes sessions on reuse', async () => {
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: customerRefreshToken });

    assert.equal(refreshRes.statusCode, 200);
    assert.ok(refreshRes.body.data.accessToken);
    assert.ok(refreshRes.body.data.refreshToken);
    assert.notEqual(refreshRes.body.data.refreshToken, customerRefreshToken);

    const rotatedToken = refreshRes.body.data.refreshToken;

    // Reusing the old refresh token triggers reuse detection
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: customerRefreshToken });
    assert.equal(reuseRes.statusCode, 401);
    assert.equal(reuseRes.body.error.code, 'TOKEN_REUSE_DETECTED');

    // Even the previously rotated token is now revoked for safety
    const revokedRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: rotatedToken });
    assert.equal(revokedRes.statusCode, 401);
  });

  await t.test('resets password with valid reset token and invalidates old password', async () => {
    const { rawTokenPreview } = await requestPasswordReset('ravi.customer@example.com');
    assert.ok(rawTokenPreview);

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: rawTokenPreview,
      password: 'NewPassword456!',
      confirmPassword: 'NewPassword456!',
    });
    assert.equal(resetRes.statusCode, 200);

    const oldLogin = await request(app).post('/api/auth/login').send({
      identifier: 'ravi.customer@example.com',
      password: 'Password123!',
    });
    assert.equal(oldLogin.statusCode, 401);

    const newLogin = await request(app).post('/api/auth/login').send({
      identifier: 'ravi.customer@example.com',
      password: 'NewPassword456!',
    });
    assert.equal(newLogin.statusCode, 200);
    customerAccessToken = newLogin.body.data.accessToken;
    customerRefreshToken = newLogin.body.data.refreshToken;

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .send({ refreshToken: customerRefreshToken });
    assert.equal(logoutRes.statusCode, 200);
  });
});
