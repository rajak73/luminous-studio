const { test } = require('node:test');
const assert = require('node:assert/strict');

delete process.env.CLOUDINARY_CLOUD_NAME;
const { imageFileFilter } = require('../middleware/upload');

const check = (file) =>
  new Promise((resolve) => {
    imageFileFilter({}, file, (err, ok) => resolve({ err, ok }));
  });

test('accepts jpg/png/webp images', async () => {
  for (const [name, mimetype] of [['a.jpg', 'image/jpeg'], ['b.JPEG', 'image/jpeg'], ['c.png', 'image/png'], ['d.webp', 'image/webp']]) {
    const { err, ok } = await check({ originalname: name, mimetype });
    assert.equal(err, null);
    assert.equal(ok, true);
  }
});

test('rejects html, svg and mismatched extensions with a 400 error', async () => {
  for (const [name, mimetype] of [
    ['x.html', 'text/html'],
    ['x.svg', 'image/svg+xml'],
    ['x.html', 'image/png'],
    ['x.png', 'text/html'],
  ]) {
    const { err } = await check({ originalname: name, mimetype });
    assert.ok(err, `${name} (${mimetype}) should be rejected`);
    assert.equal(err.status, 400);
  }
});
