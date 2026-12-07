const fs = require('fs');
const mongoose = require('mongoose');
const { env } = require('./env');

function resolveTlsOptions() {
  const explicitCa = process.env.MONGODB_TLS_CA_FILE;
  if (explicitCa && fs.existsSync(explicitCa)) {
    return { tlsCAFile: explicitCa };
  }
  // macOS Homebrew Node 26 defaults to --use-system-ca which can fail Atlas TLS verification;
  // fallback to the system PEM bundle when present on darwin.
  if (process.platform === 'darwin' && fs.existsSync('/etc/ssl/cert.pem')) {
    return { tlsCAFile: '/etc/ssl/cert.pem' };
  }
  return {};
}

async function connectDB(uriOverride) {
  const uri = uriOverride || env.mongodbUri;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured');
  }

  mongoose.set('strictQuery', true);

  const connection = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    ...resolveTlsOptions(),
  });

  return connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    readyState: mongoose.connection.readyState,
    status: states[mongoose.connection.readyState] || 'unknown',
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
  };
}

module.exports = { connectDB, disconnectDB, getDBStatus };
