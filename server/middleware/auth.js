const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { getJwtSecret } = require('../config/jwt');

// Sends exactly one response on every failure path (previously a "Bearer"
// header with no token produced two responses and a "headers already sent" error).
const protect = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }

  try {
    const admin = await Admin.findById(decoded.id).select('-password');
    if (!admin) {
      return res.status(401).json({ message: 'Not authorized, admin not found' });
    }
    req.admin = admin;
  } catch (error) {
    console.error('Auth lookup failed:', error.message);
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }

  return next();
};

module.exports = { protect };
