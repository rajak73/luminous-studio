const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const Booking = require('../models/Booking');
const Service = require('../models/Service');
const SiteSettings = require('../models/SiteSettings');
const { protect } = require('../middleware/auth');
const { bookingRateLimiter } = require('../middleware/rateLimit');
const { buildBookingData, BOOKING_STATUSES } = require('../utils/booking');
const { sendError, escapeHtml } = require('../utils/http');

const createTransporter = () => {
  if (!process.env.SMTP_USER || process.env.SMTP_USER === 'your_email@gmail.com') {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT || 587,
    secure: false,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
};

const formatDate = (date) =>
  new Date(date).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

const servicesHtml = (booking) =>
  booking.services.map(s => `• ${escapeHtml(s.name)} — ₹${Number(s.price || 0).toLocaleString('en-IN')}`).join('\n') || 'None selected';

// Tells the customer their request arrived. It is not a confirmation: the
// studio confirms the date after talking to them.
const sendRequestReceivedEmail = (transporter, booking) =>
  transporter.sendMail({
    from: process.env.SMTP_USER,
    to: booking.email,
    subject: `Booking request received — Ref: ${booking.bookingReference} | Luminos Studio`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0d0d0d;color:#f5f0e8;padding:32px;border-radius:12px;">
        <h1 style="color:#c9a84c;font-size:28px;margin-bottom:8px;">Luminos Studio</h1>
        <h2 style="color:#f5f0e8;font-weight:normal;">Booking Request Received</h2>
        <p>Dear <strong>${escapeHtml(booking.customerName)}</strong>,</p>
        <p>Thank you for choosing Luminos Studio. We have received your request and will confirm your date shortly.</p>
        <div style="background:#1a1a1a;padding:20px;border-radius:8px;margin:20px 0;border-left:4px solid #c9a84c;">
          <p><strong>Reference:</strong> ${booking.bookingReference}</p>
          <p><strong>Event Date:</strong> ${formatDate(booking.eventDate)}</p>
          <p><strong>Services:</strong></p>
          <pre style="color:#c9a84c;font-family:Arial;">${servicesHtml(booking)}</pre>
          <p><strong>Total Amount:</strong> ₹${Number(booking.totalAmount || 0).toLocaleString('en-IN')}</p>
        </div>
        <p>Our team will contact you within 24 hours to confirm details.</p>
      </div>
    `
  });

// Alerts the studio (Settings → admin email, else ADMIN_EMAIL) about a new request.
const sendStudioAlert = async (transporter, booking) => {
  const settings = await SiteSettings.findOne().lean();
  const to = settings?.adminEmail || process.env.ADMIN_EMAIL;
  if (!to) return;
  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to,
    subject: `New booking request ${booking.bookingReference} — ${booking.customerName.replace(/[\r\n]+/g, ' ')}`,
    html: `
      <p><strong>${escapeHtml(booking.customerName)}</strong> · ${escapeHtml(booking.phone)} · ${escapeHtml(booking.email)}</p>
      <p><strong>Event:</strong> ${formatDate(booking.eventDate)} ${escapeHtml(booking.eventType)}</p>
      <pre style="font-family:Arial;">${servicesHtml(booking)}</pre>
      <p><strong>Total:</strong> ₹${Number(booking.totalAmount || 0).toLocaleString('en-IN')}</p>
      ${booking.notes ? `<p><strong>Notes:</strong> ${escapeHtml(booking.notes)}</p>` : ''}
    `
  });
};

const sendBookingEmails = (transporter, booking) =>
  Promise.allSettled([sendRequestReceivedEmail(transporter, booking), sendStudioAlert(transporter, booking)])
    .then(results => results.forEach(r => r.status === 'rejected' && console.error('Email error:', r.reason?.message)));

// POST /api/bookings - public
router.post('/', bookingRateLimiter, async (req, res) => {
  try {
    // Allow booking without specific services for general inquiries.
    // Fields are whitelisted; prices/total come from the Service collection
    // and status always starts as "New" (clients can no longer set them).
    const booking = new Booking(await buildBookingData(req.body, Service));
    await booking.save();

    // Reply first; the emails go out in the background.
    const transporter = createTransporter();
    if (transporter) sendBookingEmails(transporter, booking);
    else console.log('SMTP not configured. Emails skipped.');

    res.status(201).json({ message: 'Booking request received', booking, emailQueued: Boolean(transporter) });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/bookings/booked-dates - public
router.get('/booked-dates', async (req, res) => {
  try {
    const bookings = await Booking.find({ status: { $ne: 'Cancelled' } }).select('eventDate');
    const dates = bookings.map(b => b.eventDate.toISOString().split('T')[0]);
    res.json(dates);
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/bookings - admin only
router.get('/', protect, async (req, res) => {
  try {
    const filter = {};
    if (typeof req.query.status === 'string') filter.status = req.query.status;
    const bookings = await Booking.find(filter).sort({ createdAt: -1 });
    res.json(bookings);
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/bookings/stats - admin only
router.get('/stats', protect, async (req, res) => {
  try {
    const total = await Booking.countDocuments();
    const pending = await Booking.countDocuments({ status: 'New' });
    const confirmed = await Booking.countDocuments({ status: 'Confirmed' });
    res.json({ total, pending, confirmed });
  } catch (err) {
    sendError(res, err);
  }
});

// PUT /api/bookings/:id/status - admin only
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    if (!BOOKING_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid booking status' });
    }
    const booking = await Booking.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after', runValidators: true });
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    res.json(booking);
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE /api/bookings/:id - admin only
router.delete('/:id', protect, async (req, res) => {
  try {
    const booking = await Booking.findByIdAndDelete(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    res.json({ message: 'Booking deleted' });
  } catch (err) {
    sendError(res, err);
  }
});

module.exports = router;
