// Minimal multer storage engine that streams uploads to Cloudinary.
// Replaces multer-storage-cloudinary, which only works with the 1.x SDK
// (that SDK has a high-severity advisory, GHSA-g4mf-96x5-5m2c).
// It sets the same fields the routes read: file.path is the secure URL and
// file.filename is the Cloudinary public id.
class CloudinaryStorage {
  constructor({ cloudinary, folder, allowedFormats }) {
    this.cloudinary = cloudinary;
    this.folder = folder;
    this.allowedFormats = allowedFormats;
  }

  _handleFile(req, file, cb) {
    let done = false;
    const finish = (err, info) => {
      if (done) return;
      done = true;
      cb(err, info);
    };

    const uploadStream = this.cloudinary.uploader.upload_stream(
      { folder: this.folder, allowed_formats: this.allowedFormats, resource_type: 'image' },
      (err, result) => {
        if (err) return finish(err);
        finish(null, {
          path: result.secure_url,
          filename: result.public_id,
          size: result.bytes,
        });
      }
    );

    file.stream.on('error', finish);
    uploadStream.on('error', finish);
    file.stream.pipe(uploadStream);
  }

  _removeFile(req, file, cb) {
    if (!file.filename) return cb(null);
    this.cloudinary.uploader.destroy(file.filename, { resource_type: 'image' }, (err) => cb(err || null));
  }
}

module.exports = { CloudinaryStorage };
