const { connectDB, disconnectDB } = require('../config/db');
const { validateEnv } = require('../config/env');

const User = require('../models/User');
const MechanicProfile = require('../models/MechanicProfile');
const RefreshToken = require('../models/RefreshToken');
const Vehicle = require('../models/Vehicle');
const ServiceRequest = require('../models/ServiceRequest');
const ServiceStatusHistory = require('../models/ServiceStatusHistory');
const OfflineServiceRecord = require('../models/OfflineServiceRecord');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const Complaint = require('../models/Complaint');
const Notification = require('../models/Notification');
const AdminActivityLog = require('../models/AdminActivityLog');

const ALL_MODELS = [
  User,
  MechanicProfile,
  RefreshToken,
  Vehicle,
  ServiceRequest,
  ServiceStatusHistory,
  OfflineServiceRecord,
  Payment,
  Review,
  Complaint,
  Notification,
  AdminActivityLog,
];

async function syncAllIndexes() {
  validateEnv();
  await connectDB();
  try {
    for (const Model of ALL_MODELS) {
      await Model.syncIndexes();
      console.log(`[Indexes] Synced indexes for ${Model.modelName}`);
    }
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  syncAllIndexes()
    .then(() => {
      console.log('[Indexes] All MongoDB indexes synchronized successfully');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Indexes Error]', err.message);
      process.exit(1);
    });
}

module.exports = { syncAllIndexes };
