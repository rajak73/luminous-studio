const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const jwt = require('jsonwebtoken');

// Replace the Admin model before loading the middleware (no MongoDB needed).
const adminPath = require.resolve(path.join(__dirname, '..', 'models', 'Admin.js'));
const fakeAdmin = { found: { _id: 'a1', email: 'owner@studio.test' } };
require.cache[adminPath] = {
  id: adminPath,
  filename: adminPath,
  loaded: true,
  exports: { findById: () => ({ select: async () => fakeAdmin.found }) },
};

const { protect } = require('../middleware/auth');
const { getJwtSecret } = require('../config/jwt');

const run = async (authorization) => {
  const calls = { status: [], json: 0, next: 0 };
  const res = {
    status(code) {
      calls.status.push(code);
      return this;
    },
    json() {
      calls.json += 1;
      return this;
    },
  };
  await protect({ headers: authorization === undefined ? {} : { authorization } }, res, () => {
    calls.next += 1;
  });
  return calls;
};

describe('protect middleware', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'unit-test-secret';
    fakeAdmin.found = { _id: 'a1', email: 'owner@studio.test' };
  });

  test('"Bearer" with no token sends exactly one 401 (no double response)', async () => {
    const calls = await run('Bearer');
    assert.deepEqual(calls.status, [401]);
    assert.equal(calls.json, 1);
    assert.equal(calls.next, 0);
  });

  test('missing header -> single 401', async () => {
    const calls = await run(undefined);
    assert.deepEqual(calls.status, [401]);
    assert.equal(calls.json, 1);
  });

  test('bad token -> single 401', async () => {
    const calls = await run('Bearer nonsense');
    assert.deepEqual(calls.status, [401]);
    assert.equal(calls.json, 1);
  });

  test('token signed with the old hard-coded fallback secret is rejected', async () => {
    const forged = jwt.sign({ id: 'a1' }, 'luminosbook_secret_2024');
    const calls = await run(`Bearer ${forged}`);
    assert.deepEqual(calls.status, [401]);
    assert.equal(calls.next, 0);
  });

  test('valid token for an existing admin calls next()', async () => {
    const token = jwt.sign({ id: 'a1' }, 'unit-test-secret');
    const calls = await run(`Bearer ${token}`);
    assert.deepEqual(calls.status, []);
    assert.equal(calls.next, 1);
  });

  test('valid token for a deleted admin -> single 401', async () => {
    fakeAdmin.found = null;
    const token = jwt.sign({ id: 'a1' }, 'unit-test-secret');
    const calls = await run(`Bearer ${token}`);
    assert.deepEqual(calls.status, [401]);
    assert.equal(calls.json, 1);
  });

  test('getJwtSecret throws when JWT_SECRET is unset (no fallback)', () => {
    delete process.env.JWT_SECRET;
    assert.throws(() => getJwtSecret(), /JWT_SECRET/);
  });
});
