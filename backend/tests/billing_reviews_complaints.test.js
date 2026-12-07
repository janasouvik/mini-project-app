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
const Review = require('../src/models/Review');
const Complaint = require('../src/models/Complaint');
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
    Payment.syncIndexes(),
    Review.syncIndexes(),
    Complaint.syncIndexes(),
  ]);
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    ServiceStatusHistory.deleteMany({}),
    Payment.deleteMany({}),
    Review.deleteMany({}),
    Complaint.deleteMany({}),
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
    Review.deleteMany({}),
    Complaint.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
  await disconnectDB();
});

test('Billing, Reviews & Complaints suite', async (t) => {
  let custToken;
  let otherCustToken;
  let mechToken;
  let mechId;
  let requestId;
  let paymentId;
  let complaintId;

  await t.test('creates completed service request with initial pending payment', async () => {
    const c1 = await request(app).post('/api/auth/register').send({
      name: 'Neha Customer',
      email: 'neha.cust@example.com',
      phone: '+919866666601',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    custToken = c1.body.data.accessToken;

    const c2 = await request(app).post('/api/auth/register').send({
      name: 'Stranger Customer',
      email: 'stranger.cust@example.com',
      phone: '+919866666602',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    otherCustToken = c2.body.data.accessToken;

    const veh = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        vehicleType: 'car',
        brand: 'Kia',
        model: 'Seltos',
        registrationNumber: 'KA02BR7788',
        fuelType: 'petrol',
        manufacturingYear: 2023,
      });

    const m1 = await request(app).post('/api/mechanics/register').send({
      name: 'Karan Mechanic',
      email: 'karan.mech@example.com',
      phone: '+919866666603',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: 'HSR Layout, Bengaluru',
      serviceArea: { city: 'Bengaluru', state: 'KA', radiusKm: 15, coordinates: [77.64, 12.91] },
      experience: 8,
      specialization: ['brake_problem'],
      vehicleTypes: ['car'],
    });
    mechToken = m1.body.data.accessToken;
    mechId = m1.body.data.user._id;

    await MechanicProfile.updateOne(
      { userId: mechId },
      { $set: { verificationStatus: 'approved', availability: 'online' } }
    );

    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        vehicleId: veh.body.data.vehicle._id,
        breakdownCategory: 'brake_problem',
        description: 'Rear brake caliper locked on service lane',
        coordinates: [77.638, 12.912],
        addressText: 'HSR Sector 2, Bengaluru',
        contactPhone: '+919866666601',
      });
    requestId = reqRes.body.data.serviceRequest._id;

    // Review before completion must fail
    const earlyReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ serviceRequestId: requestId, rating: 5, comment: 'Too early' });
    assert.equal(earlyReview.statusCode, 409);

    await request(app)
      .patch(`/api/requests/${requestId}/accept`)
      .set('Authorization', `Bearer ${mechToken}`);
    await request(app)
      .patch(`/api/requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechToken}`)
      .send({ status: 'en_route' });
    await request(app)
      .patch(`/api/requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechToken}`)
      .send({ status: 'arrived' });
    await request(app)
      .patch(`/api/requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechToken}`)
      .send({ status: 'in_progress' });

    const completeRes = await request(app)
      .patch(`/api/requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechToken}`)
      .send({
        status: 'completed',
        workPerformed: 'Freed caliper slide pin and bled brake line',
        finalCost: 1200,
      });
    assert.equal(completeRes.statusCode, 200);
    assert.ok(completeRes.body.data.serviceRequest.payment);
    paymentId = completeRes.body.data.serviceRequest.payment._id;
  });

  await t.test('records payment method without faking confirmation and confirms via mechanic', async () => {
    const recRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        serviceRequestId: requestId,
        paymentMethod: 'upi',
        transactionReference: 'UPI-9988776655',
        markAsPaid: false,
      });
    assert.equal(recRes.statusCode, 201);
    assert.equal(recRes.body.data.payment.paymentStatus, 'pending');

    // Customer cannot confirm payment status on behalf of mechanic
    const custConfirmBlocked = await request(app)
      .patch(`/api/payments/${paymentId}/status`)
      .set('Authorization', `Bearer ${custToken}`)
      .send({ paymentStatus: 'confirmed_paid' });
    assert.equal(custConfirmBlocked.statusCode, 403);

    // Mechanic confirms receipt
    const mechConfirm = await request(app)
      .patch(`/api/payments/${paymentId}/status`)
      .set('Authorization', `Bearer ${mechToken}`)
      .send({ paymentStatus: 'confirmed_paid' });
    assert.equal(mechConfirm.statusCode, 200);
    assert.equal(mechConfirm.body.data.payment.paymentStatus, 'confirmed_paid');

    const detailAfter = await request(app)
      .get(`/api/requests/${requestId}`)
      .set('Authorization', `Bearer ${custToken}`);
    assert.equal(detailAfter.body.data.serviceRequest.paymentStatus, 'paid');
  });

  await t.test('submits single review per completed request and updates mechanic rating', async () => {
    // Another customer cannot review someone else's service
    const strangerReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${otherCustToken}`)
      .send({ serviceRequestId: requestId, rating: 1, comment: 'Not mine' });
    assert.equal(strangerReview.statusCode, 403);

    const revRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        serviceRequestId: requestId,
        rating: 5,
        comment: 'Quick brake repair and clear billing.',
      });
    assert.equal(revRes.statusCode, 201);

    // Duplicate review for same completed service blocked
    const dupRev = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ serviceRequestId: requestId, rating: 4, comment: 'Second try' });
    assert.equal(dupRev.statusCode, 409);

    const mechReviews = await request(app)
      .get(`/api/mechanics/${mechId}/reviews`)
      .set('Authorization', `Bearer ${custToken}`);
    assert.equal(mechReviews.statusCode, 200);
    assert.equal(mechReviews.body.data.reviews.length, 1);

    const profile = await MechanicProfile.findOne({ userId: mechId }).lean();
    assert.equal(profile.averageRating, 5);
    assert.equal(profile.totalReviews, 1);
  });

  await t.test('files complaint with ownership isolation', async () => {
    const compRes = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        serviceRequestId: requestId,
        subject: 'Invoice receipt requested',
        description: 'Need a detailed breakdown of brake fluid charges on the bill.',
      });
    assert.equal(compRes.statusCode, 201);
    complaintId = compRes.body.data.complaint._id;

    const listRes = await request(app)
      .get('/api/complaints')
      .set('Authorization', `Bearer ${custToken}`);
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.data.complaints.length, 1);

    const forbiddenGet = await request(app)
      .get(`/api/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${otherCustToken}`);
    assert.equal(forbiddenGet.statusCode, 403);
  });
});
