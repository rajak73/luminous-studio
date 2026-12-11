const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { protect } = require('../middleware/auth');
const { loginRateLimiter } = require('../middleware/rateLimit');
const { getJwtSecret } = require('../config/jwt');
const { sendError } = require('../utils/http');

// POST /api/auth/login
router.post('/login', loginRateLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    // Only plain strings: an object here (e.g. {"$ne": null}) would become a MongoDB operator.
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const admin = await Admin.findOne({ email: email.trim() });
    if (!admin || !(await admin.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: admin._id, email: admin.email }, getJwtSecret(), { expiresIn: '7d' });
    res.json({ token, email: admin.email, role: admin.role });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/auth/me
router.get('/me', protect, (req, res) => {
  res.json({ valid: true, admin: req.admin });
});

module.exports = router;
