const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const { seedAdmin, validateSeedEnvironment } = require('../src/scripts/seedAdmin');

function getTestMongoUri() {
  const url = new URL(process.env.MONGODB_URI);
  url.pathname = '/srm_test';
  return url.toString();
}

test.before(async () => {
  await connectDB(getTestMongoUri());
  await User.deleteMany({});
});

test.after(async () => {
  await User.deleteMany({});
  await disconnectDB();
});

test('Admin seed script suite', async (t) => {
  await t.test('validates production seeding restrictions', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevAllow = process.env.ALLOW_PRODUCTION_ADMIN_SEED;
    const prevEmail = process.env.ADMIN_SEED_EMAIL;
    const prevPass = process.env.ADMIN_SEED_PASSWORD;

    try {
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_SEED_EMAIL = 'admin@gmail.com';
      process.env.ADMIN_SEED_PASSWORD = 'Admin@1234';
      delete process.env.ALLOW_PRODUCTION_ADMIN_SEED;

      assert.throws(() => validateSeedEnvironment(), /disabled in production/i);

      process.env.ALLOW_PRODUCTION_ADMIN_SEED = 'true';
      assert.throws(() => validateSeedEnvironment(), /default password/i);

      process.env.ADMIN_SEED_PASSWORD = 'VeryStrongProdPassword!987';
      const validated = validateSeedEnvironment();
      assert.equal(validated.nodeEnv, 'production');
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevAllow === undefined) delete process.env.ALLOW_PRODUCTION_ADMIN_SEED;
      else process.env.ALLOW_PRODUCTION_ADMIN_SEED = prevAllow;
      process.env.ADMIN_SEED_EMAIL = prevEmail;
      process.env.ADMIN_SEED_PASSWORD = prevPass;
    }
  });

  await t.test('creates admin with bcrypt hash and prevents duplicate or password overwrite', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevEmail = process.env.ADMIN_SEED_EMAIL;
    const prevPass = process.env.ADMIN_SEED_PASSWORD;

    try {
      process.env.NODE_ENV = 'development';
      process.env.ADMIN_SEED_EMAIL = 'admin@gmail.com';
      process.env.ADMIN_SEED_PASSWORD = 'Admin@1234';

      const first = await seedAdmin({ manageConnection: false });
      assert.equal(first.created, true);
      assert.equal(first.admin.email, 'admin@gmail.com');
      assert.equal(first.admin.role, 'admin');

      const stored = await User.findById(first.admin._id).select('+passwordHash');
      assert.notEqual(stored.passwordHash, 'Admin@1234');
      assert.equal(await bcrypt.compare('Admin@1234', stored.passwordHash), true);
      const originalHash = stored.passwordHash;

      // Re-running with a different password must NOT create a duplicate or overwrite password
      process.env.ADMIN_SEED_PASSWORD = 'DifferentPassword!999';
      const second = await seedAdmin({ manageConnection: false });
      assert.equal(second.created, false);

      const count = await User.countDocuments({ role: 'admin' });
      assert.equal(count, 1);

      const afterSecond = await User.findById(first.admin._id).select('+passwordHash');
      assert.equal(afterSecond.passwordHash, originalHash);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.ADMIN_SEED_EMAIL = prevEmail;
      process.env.ADMIN_SEED_PASSWORD = prevPass;
    }
  });
});
