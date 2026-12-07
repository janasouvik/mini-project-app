const bcrypt = require('bcrypt');
const { connectDB, disconnectDB } = require('../config/db');
const { validateEnv } = require('../config/env');
const User = require('../models/User');

const DEV_DEFAULT_PASSWORD = 'Admin@1234';

function validateSeedEnvironment() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const name = (process.env.ADMIN_SEED_NAME || 'System Administrator').trim();
  const email = (process.env.ADMIN_SEED_EMAIL || '').trim().toLowerCase();
  const phone = (process.env.ADMIN_SEED_PHONE || '+919999999999').trim();
  const password = process.env.ADMIN_SEED_PASSWORD || '';

  if (!email || !password) {
    throw new Error('ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD must be configured in environment');
  }

  if (password.length < 8) {
    throw new Error('ADMIN_SEED_PASSWORD must be at least 8 characters');
  }

  if (nodeEnv === 'production') {
    if (process.env.ALLOW_PRODUCTION_ADMIN_SEED !== 'true') {
      throw new Error(
        'Development admin seeding is disabled in production. Set ALLOW_PRODUCTION_ADMIN_SEED=true with a strong deployment secret to provision.'
      );
    }
    if (password === DEV_DEFAULT_PASSWORD) {
      throw new Error('Development default password cannot be used in production');
    }
  }

  return { nodeEnv, name, email, phone, password };
}

async function seedAdmin({ manageConnection = true } = {}) {
  validateEnv();
  const { nodeEnv, name, email, phone, password } = validateSeedEnvironment();

  if (manageConnection) {
    await connectDB();
  }

  try {
    const existingByEmail = await User.findOne({ email });
    if (existingByEmail) {
      if (existingByEmail.role !== 'admin') {
        throw new Error(`Account ${email} already exists with non-admin role`);
      }
      // Never overwrite an existing admin's password automatically
      console.log(`[SeedAdmin] Admin already provisioned for ${email}`);
      return { created: false, admin: existingByEmail };
    }

    const existingAdmin = await User.findOne({ role: 'admin' });
    if (existingAdmin) {
      console.log(`[SeedAdmin] Admin account already exists (${existingAdmin.email}); skipping duplicate creation`);
      return { created: false, admin: existingAdmin };
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await User.create({
      name,
      email,
      phone,
      passwordHash,
      role: 'admin',
      accountStatus: 'active',
      mustRotatePassword: nodeEnv === 'production',
    });

    console.log(`[SeedAdmin] Provisioned admin account: ${admin.email} (${admin._id})`);
    return { created: true, admin };
  } finally {
    if (manageConnection) {
      await disconnectDB();
    }
  }
}

if (require.main === module) {
  seedAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SeedAdmin Error]', err.message);
      process.exit(1);
    });
}

module.exports = { seedAdmin, validateSeedEnvironment };
