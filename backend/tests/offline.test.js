const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const request = require('supertest');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const MechanicProfile = require('../src/models/MechanicProfile');
const OfflineServiceRecord = require('../src/models/OfflineServiceRecord');
const RefreshToken = require('../src/models/RefreshToken');

function getTestMongoUri() {
  const url = new URL(process.env.MONGODB_URI);
  url.pathname = '/srm_test';
  return url.toString();
}

const app = createApp();

test.before(async () => {
  await connectDB(getTestMongoUri());
  await OfflineServiceRecord.syncIndexes();
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    OfflineServiceRecord.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
});

test.after(async () => {
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    OfflineServiceRecord.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
  await disconnectDB();
});

test('Offline Service & Emergency Cache suite', async (t) => {
  let customerToken;
  let mechToken;
  let mechUserId;

  await t.test('seeds customer and mechanic', async () => {
    const cRes = await request(app).post('/api/auth/register').send({
      name: 'Offline Customer',
      email: 'offline.cust@example.com',
      phone: '+919833333301',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    customerToken = cRes.body.data.accessToken;

    const mRes = await request(app).post('/api/mechanics/register').send({
      name: 'Offline Mech',
      email: 'offline.mech@example.com',
      phone: '+919833333302',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: 'Highway 44 Bypass, Bengaluru',
      serviceArea: { city: 'Bengaluru', state: 'KA', radiusKm: 20, coordinates: [77.61, 12.95] },
      experience: 9,
      specialization: ['engine_problem', 'flat_tyre'],
      vehicleTypes: ['car', 'suv'],
      workshopName: 'Highway 44 Garage',
    });
    mechToken = mRes.body.data.accessToken;
    mechUserId = mRes.body.data.user._id;
  });

  await t.test('blocks unapproved mechanics and customers from offline service endpoints', async () => {
    const syncRef = crypto.randomUUID();
    const payload = {
      customerName: 'Walkin Driver',
      customerPhone: '+919833333399',
      customerConsent: true,
      vehicleDetails: {
        vehicleType: 'car',
        brand: 'Tata',
        model: 'Nexon',
        registrationNumber: 'KA05MN9988',
        fuelType: 'diesel',
      },
      serviceLocation: { addressText: 'NH-44 Km 32', coordinates: [77.61, 12.95] },
      breakdownCategory: 'flat_tyre',
      workPerformed: 'Replaced spare tyre and torqued lug nuts',
      serviceDate: new Date().toISOString(),
      charges: 450,
      paymentStatus: 'paid_cash',
      syncReference: syncRef,
    };

    const custBlocked = await request(app)
      .post('/api/offline-services')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(payload);
    assert.equal(custBlocked.statusCode, 403);

    const unapprovedBlocked = await request(app)
      .post('/api/offline-services')
      .set('Authorization', `Bearer ${mechToken}`)
      .send(payload);
    assert.equal(unapprovedBlocked.statusCode, 403);
  });

  await t.test('enforces customerConsent, idempotent sync, duplicate prevention, and conflict detection', async () => {
    await MechanicProfile.updateOne(
      { userId: mechUserId },
      { $set: { verificationStatus: 'approved' } }
    );

    const syncRef1 = crypto.randomUUID();
    const syncRef2 = crypto.randomUUID();
    const ts = new Date('2026-12-07T08:00:00.000Z').toISOString();

    const baseRecord = {
      customerName: 'Sandeep Rao',
      customerPhone: '+919833333377',
      customerConsent: false,
      vehicleDetails: {
        vehicleType: 'car',
        brand: 'Honda',
        model: 'City',
        registrationNumber: 'KA03XY1122',
        fuelType: 'petrol',
      },
      serviceLocation: { addressText: 'Hosur Road Km 15', coordinates: [77.63, 12.91] },
      breakdownCategory: 'battery_failure',
      workPerformed: 'Jumpstarted battery and checked alternator output',
      serviceDate: ts,
      charges: 600,
      paymentStatus: 'paid_upi',
      syncReference: syncRef1,
      clientUpdatedAt: ts,
    };

    // Missing consent fails validation
    const noConsent = await request(app)
      .post('/api/offline-services')
      .set('Authorization', `Bearer ${mechToken}`)
      .send(baseRecord);
    assert.equal(noConsent.statusCode, 400);

    // Valid batch sync of 2 records
    const validRecord1 = { ...baseRecord, customerConsent: true };
    const validRecord2 = {
      ...validRecord1,
      customerName: 'Meera Nair',
      syncReference: syncRef2,
      charges: 350,
    };

    const batch1 = await request(app)
      .post('/api/offline-services/sync')
      .set('Authorization', `Bearer ${mechToken}`)
      .send({ records: [validRecord1, validRecord2] });

    assert.equal(batch1.statusCode, 200);
    assert.equal(batch1.body.data.results[0].status, 'SYNCED');
    assert.equal(batch1.body.data.results[1].status, 'SYNCED');

    // Re-syncing identical payload prevents duplicate creation
    const batchDuplicate = await request(app)
      .post('/api/offline-services/sync')
      .set('Authorization', `Bearer ${mechToken}`)
      .send({ records: [validRecord1] });
    assert.equal(batchDuplicate.statusCode, 200);
    assert.equal(batchDuplicate.body.data.results[0].status, 'DUPLICATE_PREVENTED');
    assert.equal(batchDuplicate.body.data.results[0].duplicatePrevented, true);

    // Syncing same syncReference with altered charges/timestamp reports CONFLICT
    const divergent = {
      ...validRecord1,
      charges: 900,
      clientUpdatedAt: new Date('2026-12-07T09:00:00.000Z').toISOString(),
    };
    const batchConflict = await request(app)
      .post('/api/offline-services/sync')
      .set('Authorization', `Bearer ${mechToken}`)
      .send({ records: [divergent] });
    assert.equal(batchConflict.statusCode, 200);
    assert.equal(batchConflict.body.data.results[0].status, 'CONFLICT');

    // Verify exact count in DB = 2 (no duplicates inserted)
    const listRes = await request(app)
      .get('/api/offline-services')
      .set('Authorization', `Bearer ${mechToken}`);
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.data.records.length, 2);
  });

  await t.test('serves verified emergency service centres for customer offline cache', async () => {
    const res = await request(app)
      .get('/api/service-centres/emergency')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.serviceCentres.length, 1);
    assert.equal(res.body.data.serviceCentres[0].workshopName, 'Highway 44 Garage');
    assert.equal(res.body.data.serviceCentres[0].phone, '+919833333302');
  });
});
