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
const RefreshToken = require('../src/models/RefreshToken');

function getTestMongoUri() {
  const url = new URL(process.env.MONGODB_URI);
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

test('Location & Geospatial Discovery suite', async (t) => {
  let customerToken;
  let mechNearToken;
  let mechNearId;
  let mechFarId;
  let mechPendingId;

  await t.test('seeds customer and three mechanics at varying distances', async () => {
    const cust = await request(app).post('/api/auth/register').send({
      name: 'Geo Customer',
      email: 'geo.cust@example.com',
      phone: '+919822222201',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    customerToken = cust.body.data.accessToken;

    // Near Bengaluru center (~1.5 km away)
    const mNear = await request(app).post('/api/mechanics/register').send({
      name: 'Near Approved Mech',
      email: 'near.mech@example.com',
      phone: '+919822222202',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: 'Cubbon Park Road, Bengaluru',
      serviceArea: { city: 'Bengaluru', state: 'KA', radiusKm: 15, coordinates: [77.601, 12.975] },
      experience: 6,
      specialization: ['engine_problem', 'flat_tyre'],
      vehicleTypes: ['car', 'suv'],
      workshopName: 'Cubbon Auto',
    });
    mechNearToken = mNear.body.data.accessToken;
    mechNearId = mNear.body.data.user._id;

    // Far (~45 km away in Tumkur direction)
    const mFar = await request(app).post('/api/mechanics/register').send({
      name: 'Far Approved Mech',
      email: 'far.mech@example.com',
      phone: '+919822222203',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: 'Nelamangala Highway, KA',
      serviceArea: { city: 'Nelamangala', state: 'KA', radiusKm: 25, coordinates: [77.38, 13.1] },
      experience: 10,
      specialization: ['battery_failure'],
      vehicleTypes: ['car'],
    });
    mechFarId = mFar.body.data.user._id;

    // Pending unverified mechanic right next to customer (must stay hidden)
    const mPending = await request(app).post('/api/mechanics/register').send({
      name: 'Pending Mech',
      email: 'pending.mech@example.com',
      phone: '+919822222204',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: 'MG Road, Bengaluru',
      serviceArea: { city: 'Bengaluru', state: 'KA', radiusKm: 15, coordinates: [77.595, 12.972] },
      experience: 2,
      specialization: ['engine_problem'],
      vehicleTypes: ['car'],
    });
    mechPendingId = mPending.body.data.user._id;

    await MechanicProfile.updateMany(
      { userId: { $in: [mechNearId, mechFarId] } },
      { $set: { verificationStatus: 'approved', availability: 'online' } }
    );
  });

  await t.test('rejects invalid coordinates on nearby query and location update', async () => {
    const badLat = await request(app)
      .get('/api/mechanics/nearby?lat=120&lng=77.59')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(badLat.statusCode, 400);

    const badPatch = await request(app)
      .patch('/api/mechanics/location')
      .set('Authorization', `Bearer ${mechNearToken}`)
      .send({ coordinates: [250, 12.97] });
    assert.equal(badPatch.statusCode, 400);
  });

  await t.test('discovers verified nearby mechanics sorted by distance and hides unverified', async () => {
    const res = await request(app)
      .get('/api/mechanics/nearby?lat=12.9716&lng=77.5946&radiusKm=10&onlyOnline=true')
      .set('Authorization', `Bearer ${customerToken}`);

    assert.equal(res.statusCode, 200);
    const list = res.body.data.mechanics;
    assert.equal(list.length, 1);
    assert.equal(list[0].name, 'Near Approved Mech');
    assert.ok(typeof list[0].distanceKm === 'number' && list[0].distanceKm < 5);
    assert.equal(list[0].email, undefined);
    assert.equal(list[0].phone, undefined);

    // Expanding radius to 60km includes far mechanic, still excludes pending
    const wideRes = await request(app)
      .get('/api/mechanics/nearby?lat=12.9716&lng=77.5946&radiusKm=60')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(wideRes.statusCode, 200);
    assert.equal(wideRes.body.data.mechanics.length, 2);
    assert.ok(wideRes.body.data.mechanics[0].distanceKm <= wideRes.body.data.mechanics[1].distanceKm);

    // Filtering by category narrows down accurately
    const catRes = await request(app)
      .get('/api/mechanics/nearby?lat=12.9716&lng=77.5946&radiusKm=60&category=flat_tyre')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(catRes.statusCode, 200);
    assert.equal(catRes.body.data.mechanics.length, 1);
    assert.equal(catRes.body.data.mechanics[0].name, 'Near Approved Mech');

    // Public detail hides unverified mechanic
    const hiddenDetail = await request(app)
      .get(`/api/mechanics/${mechPendingId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(hiddenDetail.statusCode, 404);

    const validDetail = await request(app)
      .get(`/api/mechanics/${mechNearId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(validDetail.statusCode, 200);
    assert.equal(validDetail.body.data.mechanic.workshopName, 'Cubbon Auto');
  });

  await t.test('updates mechanic live coordinates', async () => {
    const locRes = await request(app)
      .patch('/api/mechanics/location')
      .set('Authorization', `Bearer ${mechNearToken}`)
      .send({ coordinates: [77.599, 12.973] });
    assert.equal(locRes.statusCode, 200);
    assert.deepEqual(locRes.body.data.mechanicProfile.currentLocation.coordinates, [77.599, 12.973]);
  });
});
