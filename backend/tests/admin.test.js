const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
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
const OfflineServiceRecord = require('../src/models/OfflineServiceRecord');
const Complaint = require('../src/models/Complaint');
const Notification = require('../src/models/Notification');
const AdminActivityLog = require('../src/models/AdminActivityLog');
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
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    OfflineServiceRecord.deleteMany({}),
    Complaint.deleteMany({}),
    Notification.deleteMany({}),
    AdminActivityLog.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
});

test.after(async () => {
  await Promise.all([
    User.deleteMany({}),
    MechanicProfile.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceRequest.deleteMany({}),
    OfflineServiceRecord.deleteMany({}),
    Complaint.deleteMany({}),
    Notification.deleteMany({}),
    AdminActivityLog.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
  await disconnectDB();
});

test('Admin Module suite', async (t) => {
  let adminToken;
  let customerToken;
  let customerId;
  let mechanicToken;
  let mechanicUserId;
  let mechanicProfileId;
  let complaintId;

  await t.test('seeds admin, customer, mechanic, and complaint', async () => {
    const adminPassHash = await bcrypt.hash('AdminStrongPass123!', 12);
    await User.create({
      name: 'Platform Admin',
      email: 'admin.test@example.com',
      phone: '+919855555500',
      passwordHash: adminPassHash,
      role: 'admin',
      accountStatus: 'active',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      identifier: 'admin.test@example.com',
      password: 'AdminStrongPass123!',
    });
    assert.equal(loginRes.statusCode, 200);
    adminToken = loginRes.body.data.accessToken;

    const custRes = await request(app).post('/api/auth/register').send({
      name: 'Vikram Customer',
      email: 'vikram.cust@example.com',
      phone: '+919855555501',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    customerToken = custRes.body.data.accessToken;
    customerId = custRes.body.data.user._id;

    const mechRes = await request(app).post('/api/mechanics/register').send({
      name: 'Ramesh Mechanic',
      email: 'ramesh.mech@example.com',
      phone: '+919855555502',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      address: '15 Ring Road, Bengaluru',
      serviceArea: { city: 'Bengaluru', state: 'KA', radiusKm: 15, coordinates: [77.6, 12.97] },
      experience: 4,
      specialization: ['flat_tyre'],
      vehicleTypes: ['car'],
    });
    mechanicToken = mechRes.body.data.accessToken;
    mechanicUserId = mechRes.body.data.user._id;
    mechanicProfileId = mechRes.body.data.user.mechanicProfile._id;

    const complaint = await Complaint.create({
      customerId,
      mechanicId: mechanicUserId,
      subject: 'Delayed arrival without update',
      description: 'Mechanic took longer than expected to respond to phone call.',
      status: 'open',
    });
    complaintId = complaint._id.toString();
  });

  await t.test('blocks customers and mechanics from admin endpoints', async () => {
    const custBlocked = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custBlocked.statusCode, 403);

    const mechBlocked = await request(app)
      .patch(`/api/admin/mechanics/${mechanicProfileId}/verification`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ verificationStatus: 'approved' });
    assert.equal(mechBlocked.statusCode, 403);
  });

  await t.test('returns accurate live dashboard stats and approves mechanic with audit log', async () => {
    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dashRes.statusCode, 200);
    assert.equal(dashRes.body.data.stats.totalCustomers, 1);
    assert.equal(dashRes.body.data.stats.totalMechanics, 1);
    assert.equal(dashRes.body.data.stats.pendingMechanicVerifications, 1);
    assert.equal(dashRes.body.data.stats.openComplaints, 1);

    const approveRes = await request(app)
      .patch(`/api/admin/mechanics/${mechanicProfileId}/verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verificationStatus: 'approved',
        verificationRemarks: 'Documents verified',
      });
    assert.equal(approveRes.statusCode, 200);
    assert.equal(approveRes.body.data.mechanicProfile.verificationStatus, 'approved');

    const mechNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${mechanicToken}`);
    assert.equal(mechNotifs.body.data.notifications[0].type, 'VERIFICATION_UPDATE');
  });

  await t.test('suspends customer, manages offline service, resolves complaint, and records logs', async () => {
    const suspendRes = await request(app)
      .patch(`/api/admin/customers/${customerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ accountStatus: 'suspended', reason: 'Abuse check' });
    assert.equal(suspendRes.statusCode, 200);

    const custBlockedAfterSuspend = await request(app)
      .get('/api/customers/profile')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custBlockedAfterSuspend.statusCode, 403);
    assert.equal(custBlockedAfterSuspend.body.error.code, 'ACCOUNT_RESTRICTED');

    // Reactivate customer
    await request(app)
      .patch(`/api/admin/customers/${customerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ accountStatus: 'active', reason: 'Cleared' });

    // Admin creates offline service record
    const offRes = await request(app)
      .post('/api/admin/offline-services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerName: 'Walkin Support',
        customerPhone: '+919855555599',
        customerConsent: true,
        vehicleDetails: {
          vehicleType: 'car',
          brand: 'Suzuki',
          model: 'Swift',
          registrationNumber: 'KA01AD4455',
        },
        serviceLocation: { addressText: 'Support Desk Bengaluru' },
        breakdownCategory: 'battery_failure',
        workPerformed: 'Battery tested and replaced fuse',
        serviceDate: new Date().toISOString(),
        charges: 300,
        paymentStatus: 'paid_cash',
        syncReference: crypto.randomUUID(),
      });
    assert.equal(offRes.statusCode, 201);

    // Resolve complaint
    const compRes = await request(app)
      .patch(`/api/admin/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        adminResponse: 'Issued warning to mechanic and refunded callout fee.',
      });
    assert.equal(compRes.statusCode, 200);
    assert.equal(compRes.body.data.complaint.status, 'resolved');
    assert.ok(compRes.body.data.complaint.resolvedAt);

    // Verify activity logs captured all admin actions
    const logsRes = await request(app)
      .get('/api/admin/activity-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(logsRes.statusCode, 200);
    assert.ok(logsRes.body.data.logs.length >= 5);
  });
});
