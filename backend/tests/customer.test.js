const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Vehicle = require('../src/models/Vehicle');
const ServiceRequest = require('../src/models/ServiceRequest');
const ServiceStatusHistory = require('../src/models/ServiceStatusHistory');
const RefreshToken = require('../src/models/RefreshToken');

function getTestMongoUri() {
  const url = new URL(process.env.MONGODB_URI);
  url.pathname = '/srm_test';
  return url.toString();
}

const app = createApp();

test.before(async () => {
  await connectDB(getTestMongoUri());
  await Vehicle.syncIndexes();
  await ServiceRequest.syncIndexes();
  await Promise.all([
    User.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    ServiceStatusHistory.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
});

test.after(async () => {
  await Promise.all([
    User.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    ServiceStatusHistory.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
  await disconnectDB();
});

test('Customer Module suite', async (t) => {
  let customerAToken;
  let customerBToken;
  let vehicleAId;
  let requestAId;

  await t.test('creates two customer accounts for ownership isolation tests', async () => {
    const resA = await request(app).post('/api/auth/register').send({
      name: 'Customer A',
      email: 'customera@example.com',
      phone: '+919800000001',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    assert.equal(resA.statusCode, 201);
    customerAToken = resA.body.data.accessToken;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'Customer B',
      email: 'customerb@example.com',
      phone: '+919800000002',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    assert.equal(resB.statusCode, 201);
    customerBToken = resB.body.data.accessToken;
  });

  await t.test('updates and retrieves customer profile', async () => {
    const patchRes = await request(app)
      .patch('/api/customers/profile')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ name: 'Customer A Updated' });

    assert.equal(patchRes.statusCode, 200);
    assert.equal(patchRes.body.data.user.name, 'Customer A Updated');

    const getRes = await request(app)
      .get('/api/customers/profile')
      .set('Authorization', `Bearer ${customerAToken}`);
    assert.equal(getRes.statusCode, 200);
    assert.equal(getRes.body.data.user.name, 'Customer A Updated');
    assert.equal(getRes.body.data.summary.vehicleCount, 0);
  });

  await t.test('adds vehicle, blocks duplicate registration, and enforces ownership', async () => {
    const createRes = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        vehicleType: 'car',
        brand: 'Hyundai',
        model: 'i20',
        registrationNumber: 'KA-01-AB-1234',
        fuelType: 'petrol',
        manufacturingYear: 2021,
      });

    assert.equal(createRes.statusCode, 201);
    assert.equal(createRes.body.data.vehicle.registrationNumber, 'KA01AB1234');
    vehicleAId = createRes.body.data.vehicle._id;

    // Duplicate registration (with spaces) for same owner blocked
    const dupRes = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        vehicleType: 'car',
        brand: 'Hyundai',
        model: 'i20',
        registrationNumber: 'KA 01 AB 1234',
        fuelType: 'petrol',
        manufacturingYear: 2021,
      });
    assert.equal(dupRes.statusCode, 409);

    // Another customer cannot read or update Customer A's vehicle
    const forbiddenGet = await request(app)
      .get(`/api/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${customerBToken}`);
    assert.equal(forbiddenGet.statusCode, 403);

    // Update vehicle
    const patchRes = await request(app)
      .patch(`/api/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ model: 'i20 N Line' });
    assert.equal(patchRes.statusCode, 200);
    assert.equal(patchRes.body.data.vehicle.model, 'i20 N Line');
  });

  await t.test('creates breakdown service request and status history', async () => {
    // Customer B cannot create a request using Customer A's vehicle
    const crossVehicleRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customerBToken}`)
      .send({
        vehicleId: vehicleAId,
        breakdownCategory: 'battery_failure',
        description: 'Car battery dead near toll gate',
        coordinates: [77.5946, 12.9716],
        addressText: 'Electronic City Toll Gate, Bengaluru',
        locationSource: 'gps',
        contactPhone: '+919800000002',
      });
    assert.equal(crossVehicleRes.statusCode, 403);

    // Valid request by Customer A
    const createReqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        vehicleId: vehicleAId,
        breakdownCategory: 'flat_tyre',
        description: 'Rear left tyre punctured on highway shoulder',
        coordinates: [77.5946, 12.9716],
        addressText: 'NICE Road Junction, Bengaluru',
        locationSource: 'gps',
        contactPhone: '+919800000001',
        isEmergency: true,
      });

    assert.equal(createReqRes.statusCode, 201);
    const reqDoc = createReqRes.body.data.serviceRequest;
    assert.equal(reqDoc.status, 'pending');
    assert.equal(reqDoc.isEmergency, true);
    assert.equal(reqDoc.statusHistory.length, 1);
    assert.equal(reqDoc.statusHistory[0].newStatus, 'pending');
    requestAId = reqDoc._id;

    // Cannot delete vehicle while request is active
    const delBlocked = await request(app)
      .delete(`/api/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${customerAToken}`);
    assert.equal(delBlocked.statusCode, 409);
  });

  await t.test('lists, fetches detail, and cancels pending request', async () => {
    const listRes = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${customerAToken}`);
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.data.requests.length, 1);

    // Customer B cannot view Customer A's request
    const forbiddenDetail = await request(app)
      .get(`/api/requests/${requestAId}`)
      .set('Authorization', `Bearer ${customerBToken}`);
    assert.equal(forbiddenDetail.statusCode, 403);

    // Cancel request
    const cancelRes = await request(app)
      .patch(`/api/requests/${requestAId}/cancel`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ reason: 'Found local help nearby' });
    assert.equal(cancelRes.statusCode, 200);
    assert.equal(cancelRes.body.data.serviceRequest.status, 'cancelled');
    assert.equal(cancelRes.body.data.serviceRequest.statusHistory.length, 2);

    // Cannot cancel twice
    const cancelAgain = await request(app)
      .patch(`/api/requests/${requestAId}/cancel`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ reason: 'Retry cancel' });
    assert.equal(cancelAgain.statusCode, 409);

    // Now vehicle can be archived/deleted
    const delOk = await request(app)
      .delete(`/api/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${customerAToken}`);
    assert.equal(delOk.statusCode, 200);
  });
});
