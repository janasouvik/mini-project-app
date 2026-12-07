const express = require('express');
const { getDBStatus } = require('../config/db');
const { env } = require('../config/env');
const { sendSuccess } = require('../utils/apiResponse');

const router = express.Router();

router.get('/', (_req, res) => {
  const db = getDBStatus();
  const isHealthy = db.readyState === 1 || env.nodeEnv === 'test';

  const data = {
    service: 'smart-roadside-mechanic-backend',
    status: isHealthy ? 'ok' : 'degraded',
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: db.status,
    },
  };

  if (env.nodeEnv !== 'production') {
    data.database.name = db.name;
  }

  return sendSuccess(res, {
    statusCode: isHealthy ? 200 : 503,
    message: isHealthy ? 'Service healthy' : 'Database unavailable',
    data,
  });
});

module.exports = router;
