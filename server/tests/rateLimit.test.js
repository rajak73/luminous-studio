const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter } = require('../middleware/rateLimit');

test('rate limiter returns 429 after the limit, per client IP', () => {
  const limiter = createRateLimiter({ windowMs: 60000, max: 2 });
  const statuses = [];
  const res = { set() {}, status(code) { statuses.push(code); return { json() {} }; } };
  let passed = 0;
  for (let i = 0; i < 3; i++) limiter({ ip: '1.1.1.1' }, res, () => passed++);
  limiter({ ip: '2.2.2.2' }, res, () => passed++);
  assert.equal(passed, 3);
  assert.deepEqual(statuses, [429]);
});
