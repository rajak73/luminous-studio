const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough, Writable } = require('node:stream');
const { CloudinaryStorage } = require('../utils/cloudinaryStorage');

function fakeCloudinary({ fail = false } = {}) {
  const calls = { destroyed: [] };
  return {
    calls,
    uploader: {
      upload_stream(opts, cb) {
        calls.opts = opts;
        const chunks = [];
        return new Writable({
          write(chunk, _enc, next) { chunks.push(chunk); next(); },
          final(next) {
            if (fail) cb(new Error('upload failed'));
            else cb(null, {
              secure_url: `https://res.cloudinary.com/demo/${opts.folder}/a.png`,
              public_id: `${opts.folder}/a`,
              bytes: Buffer.concat(chunks).length,
            });
            next();
          },
        });
      },
      destroy(id, _opts, cb) { calls.destroyed.push(id); cb(null); },
    },
  };
}

const run = (storage, data) =>
  new Promise((resolve) => {
    const stream = new PassThrough();
    storage._handleFile({}, { stream }, (err, info) => resolve({ err, info }));
    stream.end(Buffer.from(data));
  });

test('uploads the stream and returns the secure URL as path', async () => {
  const cloudinary = fakeCloudinary();
  const storage = new CloudinaryStorage({ cloudinary, folder: 'luminosbook', allowedFormats: ['png'] });
  const { err, info } = await run(storage, 'hello');
  assert.equal(err, null);
  assert.equal(info.path, 'https://res.cloudinary.com/demo/luminosbook/a.png');
  assert.equal(info.filename, 'luminosbook/a');
  assert.equal(info.size, 5);
  assert.deepEqual(cloudinary.calls.opts.allowed_formats, ['png']);
  assert.equal(cloudinary.calls.opts.resource_type, 'image');
});

test('passes an upload error back to multer', async () => {
  const storage = new CloudinaryStorage({ cloudinary: fakeCloudinary({ fail: true }), folder: 'f', allowedFormats: ['png'] });
  const { err } = await run(storage, 'x');
  assert.match(err.message, /upload failed/);
});

test('removes the uploaded image when multer asks', async () => {
  const cloudinary = fakeCloudinary();
  const storage = new CloudinaryStorage({ cloudinary, folder: 'f', allowedFormats: ['png'] });
  await new Promise((resolve) => storage._removeFile({}, { filename: 'f/a' }, resolve));
  assert.deepEqual(cloudinary.calls.destroyed, ['f/a']);
});
