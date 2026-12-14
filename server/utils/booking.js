const mongoose = require('mongoose');

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

const optionalString = (value, field, max) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw badRequest(`${field} must be text`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw badRequest(`${field} is too long`);
  return trimmed;
};

const requiredString = (value, field, max) => {
  const result = optionalString(value, field, max);
  if (!result) throw badRequest(`${field} is required`);
  return result;
};

/**
 * Build the fields of a new public booking from an untrusted request body.
 *
 * Only whitelisted fields are copied. The client may choose WHICH services it
 * wants (by id), but names, prices and the total are always taken from the
 * Service collection, and the status always starts as "New".
 *
 * @param {object} body   request body
 * @param {{ find: Function }} ServiceModel  mongoose model (injectable for tests)
 */
const buildBookingData = async (body, ServiceModel) => {
  if (!body || typeof body !== 'object') throw badRequest('Invalid booking request');

  const customerName = requiredString(body.customerName, 'Name', 120);
  const email = requiredString(body.email, 'Email', 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Email is invalid');
  const phone = requiredString(body.phone, 'Phone', 30);
  const eventType = optionalString(body.eventType, 'Event type', 100);
  const notes = optionalString(body.notes, 'Notes', 2000);

  const eventDate = new Date(requiredString(body.eventDate, 'Event date', 40));
  if (Number.isNaN(eventDate.getTime())) throw badRequest('Event date is invalid');

  const requested = Array.isArray(body.services) ? body.services : [];
  if (requested.length > 50) throw badRequest('Too many services');
  const ids = requested.map((s) => (s && typeof s === 'object' ? s.serviceId : s));
  if (!ids.every((id) => mongoose.isValidObjectId(id))) throw badRequest('Invalid service selected');

  let services = [];
  if (ids.length > 0) {
    const uniqueIds = [...new Set(ids.map(String))];
    const found = await ServiceModel.find({ _id: { $in: uniqueIds }, isActive: { $ne: false } });
    const byId = new Map(found.map((svc) => [String(svc._id), svc]));
    if (byId.size !== uniqueIds.length) throw badRequest('One or more selected services are not available');
    services = ids.map((id) => {
      const svc = byId.get(String(id));
      return { serviceId: svc._id, name: svc.name, price: Number(svc.price) || 0 };
    });
  }

  const totalAmount = services.reduce((sum, s) => sum + s.price, 0);

  return {
    customerName,
    email,
    phone,
    eventDate,
    eventType,
    notes,
    services,
    totalAmount,
    status: 'New',
  };
};

const BOOKING_STATUSES = ['New', 'Contacted', 'Confirmed', 'Completed', 'Cancelled'];

module.exports = { buildBookingData, BOOKING_STATUSES };
