const multer = require('multer');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Only raster images are accepted (SVG/HTML could carry scripts).
const ALLOWED_IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const imageFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];
  if (ALLOWED_IMAGE_TYPES[file.mimetype] && allowedExts.includes(ext)) {
    return cb(null, true);
  }
  const err = new Error('Only JPG, PNG or WebP images are allowed');
  err.status = 400;
  return cb(err);
};

// Configure Cloudinary if credentials are provided
let storage;

if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });

  storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: 'luminosbook',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp']
    }
  });
  console.log('☁️  Cloudinary storage configured for uploads');
} else {
  storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, path.join(__dirname, '../uploads'));
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      // Extension comes from the (already filtered) MIME type, never from the
      // client's file name, so an upload can't be served back as .html/.svg.
      cb(null, uniqueSuffix + ALLOWED_IMAGE_TYPES[file.mimetype]);
    }
  });
  console.log('📁 Local storage configured for uploads (Cloudinary credentials missing)');
}

const upload = multer({
  storage: storage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }
});

module.exports = { upload, imageFileFilter, ALLOWED_IMAGE_TYPES };
