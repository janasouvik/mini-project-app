const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const request = require('supertest');
const { io: Client } = require('socket.io-client');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const { attachSocketServer } = require('../src/sockets/socketServer');
const User = require('../src/models/User');
const MechanicProfile = require('../src/models/MechanicProfile');
const Vehicle = require('../src/models/Vehicle');
const ServiceRequest = require('../src/models/ServiceRequest');
const ServiceStatusHistory = require('../src/models/ServiceStatusHistory');
const Notification = require('../src/models/Notification');
const RefreshToken = require('../src/models/RefreshToken');

function getTestMongoUri() {
  const url = new URL(process.env.MONGODB_URI);
  url.pathname = '/srm_test';
  return url.toString();
}

function waitForEvent(socket, eventName, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event: ${eventName}`));
    }, timeoutMs);
    socket.once(eventName, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

let server;
let io;
let baseUrl;
const app = createApp();

test.before(async () => {
  await connectDB(getTestMongoUri());
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    ServiceStatusHistory.deleteMany({}),
    Notification.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);

  server = http.createServer(app);
  io = attachSocketServer(server, '*');
  app.set('io', io);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  if (io) io.close();
  if (server) await new Promise((resolve) => server.close(resolve));
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    ServiceStatusHistory.deleteMany({}),
    Notification.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
  await disconnectDB();
});

test('Real-Time Socket.IO & Notifications suite', async (t) => {
  let custToken;
  let otherCustToken;
  let mechToken;
  let mechUserId;
  let vehicleId;
  let requestId;

  await t.test('seeds users, vehicle, and approved online mechanic', async () => {
    const c1 = await request(app).post('/api/auth/register').send({
      name: 'Realtime Customer',
      email: 'rt.cust@example.com',
      phone: '+919844444401',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    custToken = c1.body.data.accessToken;

    const c2 = await request(app).post('/api/auth/register').send({
      name: 'Other Customer',
      email: 'rt.other@example.com',
      phone: '+919844444402',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    otherCustToken = c2.body.data.accessToken;

    const veh = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        vehicleType: 'car',
        brand: 'Toyota',
        model: 'Innova',
        registrationNumber: 'KA01RT9000',
        fuelType: 'diesel',
        manufacturingYear: 2023,
      });
    vehicleId = veh.body.data.vehicle._id;

    const m1 = await request(app).post('/api/mechanics/register').send({
      name: 'Realtime Mech',
      email: 'rt.mech@example.com',
      phone: '+919844444403',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: 'Indiranagar, Bengaluru',
      serviceArea: { city: 'Bengaluru', state: 'KA', radiusKm: 15, coordinates: [77.64, 12.97] },
      experience: 7,
      specialization: ['engine_problem'],
      vehicleTypes: ['car'],
    });
    mechToken = m1.body.data.accessToken;
    mechUserId = m1.body.data.user._id;

    await MechanicProfile.updateOne(
      { userId: mechUserId },
      { $set: { verificationStatus: 'approved', availability: 'online' } }
    );
  });

  await t.test('rejects unauthenticated socket connection', async () => {
    const unauth = Client(baseUrl, { autoConnect: true, reconnection: false });
    const err = await new Promise((resolve) => {
      unauth.on('connect_error', resolve);
    });
    assert.ok(err.message.includes('UNAUTHORIZED'));
    unauth.close();
  });

  await t.test('streams request events, live location, room auth, and persisted notifications', async () => {
    const custSocket = Client(baseUrl, { auth: { token: custToken }, transports: ['websocket'] });
    const otherSocket = Client(baseUrl, { auth: { token: otherCustToken }, transports: ['websocket'] });
    const mechSocket = Client(baseUrl, { auth: { token: mechToken }, transports: ['websocket'] });

    await Promise.all([
      waitForEvent(custSocket, 'connect'),
      waitForEvent(otherSocket, 'connect'),
      waitForEvent(mechSocket, 'connect'),
    ]);

    try {
      const incomingPromise = waitForEvent(mechSocket, 'request:new');
      const createRes = await request(app)
        .post('/api/requests')
        .set('Authorization', `Bearer ${custToken}`)
        .send({
          vehicleId,
          breakdownCategory: 'engine_problem',
          description: 'Engine stalled on flyover',
          coordinates: [77.635, 12.972],
          addressText: 'Domlur Flyover, Bengaluru',
          contactPhone: '+919844444401',
        });
      assert.equal(createRes.statusCode, 201);
      requestId = createRes.body.data.serviceRequest._id;

      const incomingEvt = await incomingPromise;
      assert.equal(incomingEvt.requestId, requestId);

      // Customer joins their request room; unrelated customer is rejected
      const custJoin = await new Promise((resolve) =>
        custSocket.emit('request:join', { requestId }, resolve)
      );
      assert.equal(custJoin.ok, true);

      const otherJoin = await new Promise((resolve) =>
        otherSocket.emit('request:join', { requestId }, resolve)
      );
      assert.equal(otherJoin.ok, false);
      assert.equal(otherJoin.error, 'Forbidden');

      // Mechanic accepts -> customer receives request:accepted + notification:new
      const acceptedPromise = waitForEvent(custSocket, 'request:accepted');
      const notifPromise = waitForEvent(custSocket, 'notification:new');
      const acceptRes = await request(app)
        .patch(`/api/requests/${requestId}/accept`)
        .set('Authorization', `Bearer ${mechToken}`);
      assert.equal(acceptRes.statusCode, 200);

      const acceptedEvt = await acceptedPromise;
      assert.equal(acceptedEvt.requestId, requestId);
      const notifEvt = await notifPromise;
      assert.equal(notifEvt.notification.type, 'REQUEST_ACCEPTED');

      // Mechanic emits live coordinate update -> customer receives tracking:mechanic_location
      const trackingPromise = waitForEvent(custSocket, 'tracking:mechanic_location');
      const locAck = await new Promise((resolve) =>
        mechSocket.emit(
          'mechanic:location_update',
          { requestId, latitude: 12.9718, longitude: 77.638 },
          resolve
        )
      );
      assert.equal(locAck.ok, true);
      const trackingEvt = await trackingPromise;
      assert.deepEqual(trackingEvt.coordinates, [77.638, 12.9718]);

      // Mechanic advances status -> customer receives request:status_updated
      const statusPromise = waitForEvent(custSocket, 'request:status_updated');
      const statusRes = await request(app)
        .patch(`/api/requests/${requestId}/status`)
        .set('Authorization', `Bearer ${mechToken}`)
        .send({ status: 'en_route' });
      assert.equal(statusRes.statusCode, 200);
      const statusEvt = await statusPromise;
      assert.equal(statusEvt.status, 'en_route');

      // Persisted notifications inbox check & mark read
      const inboxRes = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${custToken}`);
      assert.equal(inboxRes.statusCode, 200);
      assert.equal(inboxRes.body.data.unreadCount, 2);

      const markAllRes = await request(app)
        .patch('/api/notifications/read-all')
        .set('Authorization', `Bearer ${custToken}`);
      assert.equal(markAllRes.statusCode, 200);

      const inboxAfter = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${custToken}`);
      assert.equal(inboxAfter.body.data.unreadCount, 0);
    } finally {
      custSocket.close();
      otherSocket.close();
      mechSocket.close();
    }
  });
});
