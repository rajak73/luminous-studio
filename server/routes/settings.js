const express = require('express');
const router = express.Router();
const SiteSettings = require('../models/SiteSettings');
const { protect } = require('../middleware/auth');
const { sendError } = require('../utils/http');

// GET /api/settings - public
router.get('/', async (req, res) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) {
      settings = await SiteSettings.create({});
    }
    res.json(settings);
  } catch (err) {
    sendError(res, err);
  }
});

// PUT /api/settings - admin only
router.put('/', protect, async (req, res) => {
  try {
    const allowedUpdates = {};
    const allowList = [
      'email', 'phone', 'address', 'adminEmail', 'heroTitle', 'heroSubtitle', 'whatsappNumber', 'aboutText',
      'instagramUrl', 'facebookUrl', 'youtubeUrl', 'twitterUrl', 'linkedinUrl'
    ];
    for (const key of allowList) {
      if (req.body[key] !== undefined) {
        if (key === 'whatsappNumber') {
          allowedUpdates[key] = req.body[key].replace(/[^0-9]/g, '');
        } else {
          allowedUpdates[key] = req.body[key];
        }
      }
    }

    let settings = await SiteSettings.findOne();
    if (!settings) {
      settings = new SiteSettings(allowedUpdates);
      await settings.save();
    } else {
      settings = await SiteSettings.findByIdAndUpdate(settings._id, allowedUpdates, { returnDocument: 'after' });
    }
    res.json(settings);
  } catch (err) {
    sendError(res, err);
  }
});

module.exports = router;
