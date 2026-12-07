const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');

test('GET /api/health returns service status payload', async () => {
  const app = createApp();
  const res = await request(app).get('/api/health');

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.service, 'smart-roadside-mechanic-backend');
  assert.ok(res.body.data.timestamp);
});

test('GET /api/non-existent returns structured 404 JSON', async () => {
  const app = createApp();
  const res = await request(app).get('/api/does-not-exist');

  assert.equal(res.statusCode, 404);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'NOT_FOUND');
});
