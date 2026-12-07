const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const MechanicProfile = require('../src/models/MechanicProfile');
const Vehicle = require('../src/models/Vehicle');
const ServiceRequest = require('../src/models/ServiceRequest');
const ServiceStatusHistory = require('../src/models/ServiceStatusHistory');
const Payment = require('../src/models/Payment');
const RefreshToken = require('../src/models/RefreshToken');

function getTestMongoUri() {
  const url = new URL(process.env.MONGODB_URI);
  url.pathname = '/srm_test';
  return url.toString();
}

const app = createApp();

test.before(async () => {
  await connectDB(getTestMongoUri());
  await Promise.all([
    MechanicProfile.syncIndexes(),
    Payment.syncIndexes(),
    ServiceRequest.syncIndexes(),
  ]);
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    ServiceStatusHistory.deleteMany({}),
    Payment.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
});

test.after(async () => {
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    ServiceStatusHistory.deleteMany({}),
    Payment.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
  await disconnectDB();
});

test('Mechanic Module suite', async (t) => {
  let customerToken;
  let mech1Token;
  let mech1UserId;
  let mech2Token;
  let mech2UserId;
  let vehicleId;
  let raceRequestId;
  let rejectTestRequestId;

  await t.test('seeds customer, vehicle, two mechanics, and two requests', async () => {
    const custRes = await request(app).post('/api/auth/register').send({
      name: 'Arjun Customer',
      email: 'arjun.cust@example.com',
      phone: '+919811111101',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    customerToken = custRes.body.data.accessToken;

    const vehRes = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        vehicleType: 'car',
        brand: 'Maruti',
        model: 'Baleno',
        registrationNumber: 'MH12CD5678',
        fuelType: 'petrol',
        manufacturingYear: 2022,
      });
    vehicleId = vehRes.body.data.vehicle._id;

    const m1Res = await request(app).post('/api/mechanics/register').send({
      name: 'Mechanic One',
      email: 'mech1@example.com',
      phone: '+919811111102',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: '10 MG Road, Pune',
      serviceArea: { city: 'Pune', state: 'MH', radiusKm: 15, coordinates: [73.8567, 18.5204] },
      experience: 5,
      specialization: ['engine_problem', 'battery_failure'],
      vehicleTypes: ['car', 'suv'],
    });
    mech1Token = m1Res.body.data.accessToken;
    mech1UserId = m1Res.body.data.user._id;

    const m2Res = await request(app).post('/api/mechanics/register').send({
      name: 'Mechanic Two',
      email: 'mech2@example.com',
      phone: '+919811111103',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: '20 FC Road, Pune',
      serviceArea: { city: 'Pune', state: 'MH', radiusKm: 15, coordinates: [73.8415, 18.5284] },
      experience: 8,
      specialization: ['flat_tyre', 'battery_failure'],
      vehicleTypes: ['car'],
    });
    mech2Token = m2Res.body.data.accessToken;
    mech2UserId = m2Res.body.data.user._id;

    const r1 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        vehicleId,
        breakdownCategory: 'battery_failure',
        description: 'Car will not crank near station',
        coordinates: [73.855, 18.52],
        addressText: 'Pune Station Road',
        contactPhone: '+919811111101',
      });
    raceRequestId = r1.body.data.serviceRequest._id;

    const r2 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        vehicleId,
        breakdownCategory: 'flat_tyre',
        description: 'Front right tyre punctured',
        coordinates: [73.85, 18.525],
        addressText: 'JM Road, Pune',
        contactPhone: '+919811111101',
      });
    rejectTestRequestId = r2.body.data.serviceRequest._id;
  });

  await t.test('blocks unapproved mechanics from availability and accepting jobs', async () => {
    const availRes = await request(app)
      .patch('/api/mechanics/availability')
      .set('Authorization', `Bearer ${mech1Token}`)
      .send({ availability: 'online', coordinates: [73.8567, 18.5204] });
    assert.equal(availRes.statusCode, 403);
    assert.equal(availRes.body.error.code, 'MECHANIC_NOT_VERIFIED');

    const acceptRes = await request(app)
      .patch(`/api/requests/${raceRequestId}/accept`)
      .set('Authorization', `Bearer ${mech1Token}`);
    assert.equal(acceptRes.statusCode, 403);
  });

  await t.test('updates mechanic profile and enables availability once approved', async () => {
    const patchRes = await request(app)
      .patch('/api/mechanics/profile')
      .set('Authorization', `Bearer ${mech1Token}`)
      .send({ workshopName: 'Mech One Express', experience: 7 });
    assert.equal(patchRes.statusCode, 200);
    assert.equal(patchRes.body.data.mechanicProfile.workshopName, 'Mech One Express');
    assert.equal(patchRes.body.data.mechanicProfile.experience, 7);

    // Approve both mechanics for dispatch testing
    await MechanicProfile.updateMany(
      { userId: { $in: [mech1UserId, mech2UserId] } },
      { $set: { verificationStatus: 'approved', verifiedAt: new Date() } }
    );

    const online1 = await request(app)
      .patch('/api/mechanics/availability')
      .set('Authorization', `Bearer ${mech1Token}`)
      .send({ availability: 'online', coordinates: [73.8567, 18.5204] });
    assert.equal(online1.statusCode, 200);
    assert.equal(online1.body.data.mechanicProfile.availability, 'online');

    const incoming = await request(app)
      .get('/api/mechanics/requests')
      .set('Authorization', `Bearer ${mech1Token}`);
    assert.equal(incoming.statusCode, 200);
    assert.equal(incoming.body.data.incomingRequests.length, 2);
  });

  await t.test('prevents duplicate acceptance under concurrent requests', async () => {
    const [res1, res2] = await Promise.all([
      request(app)
        .patch(`/api/requests/${raceRequestId}/accept`)
        .set('Authorization', `Bearer ${mech1Token}`),
      request(app)
        .patch(`/api/requests/${raceRequestId}/accept`)
        .set('Authorization', `Bearer ${mech2Token}`),
    ]);

    const statuses = [res1.statusCode, res2.statusCode].sort();
    assert.deepEqual(statuses, [200, 409]);

    const winnerToken = res1.statusCode === 200 ? mech1Token : mech2Token;
    const loserToken = res1.statusCode === 200 ? mech2Token : mech1Token;
    const winnerId = res1.statusCode === 200 ? mech1UserId : mech2UserId;

    // Ensure loser can reject the second request without cancelling it for winner
    const rejectRes = await request(app)
      .patch(`/api/requests/${rejectTestRequestId}/reject`)
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ reason: 'Too far' });
    assert.equal(rejectRes.statusCode, 200);

    const loserInbox = await request(app)
      .get('/api/mechanics/requests')
      .set('Authorization', `Bearer ${loserToken}`);
    assert.equal(loserInbox.body.data.incomingRequests.length, 0);

    // Invalid jump accepted -> completed rejected
    const badJump = await request(app)
      .patch(`/api/requests/${raceRequestId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'completed', workPerformed: 'Fixed', finalCost: 500 });
    assert.equal(badJump.statusCode, 409);

    // Sequential status workflow
    const enRoute = await request(app)
      .patch(`/api/requests/${raceRequestId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'en_route', coordinates: [73.856, 18.5202] });
    assert.equal(enRoute.statusCode, 200);
    assert.equal(enRoute.body.data.serviceRequest.status, 'en_route');

    const arrived = await request(app)
      .patch(`/api/requests/${raceRequestId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'arrived' });
    assert.equal(arrived.statusCode, 200);

    const inProgress = await request(app)
      .patch(`/api/requests/${raceRequestId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'in_progress' });
    assert.equal(inProgress.statusCode, 200);

    // Completing without workPerformed/finalCost fails validation
    const missingDetails = await request(app)
      .patch(`/api/requests/${raceRequestId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'completed' });
    assert.equal(missingDetails.statusCode, 400);

    const completed = await request(app)
      .patch(`/api/requests/${raceRequestId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({
        status: 'completed',
        workPerformed: 'Jumpstarted vehicle and cleaned corroded battery terminals',
        finalCost: 650,
      });
    assert.equal(completed.statusCode, 200);
    assert.equal(completed.body.data.serviceRequest.status, 'completed');
    assert.equal(completed.body.data.serviceRequest.finalCost, 650);

    const payment = await Payment.findOne({ serviceRequestId: raceRequestId }).lean();
    assert.ok(payment);
    assert.equal(payment.amount, 650);
    assert.equal(payment.paymentStatus, 'pending');

    const winnerProfile = await MechanicProfile.findOne({ userId: winnerId }).lean();
    assert.equal(winnerProfile.completedJobsCount, 1);
    assert.equal(winnerProfile.availability, 'online');
  });
});
