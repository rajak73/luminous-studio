const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { buildBookingData } = require('../utils/booking');

const svcA = { _id: new mongoose.Types.ObjectId(), name: 'Wedding Package', price: 45000, isActive: true };
const svcB = { _id: new mongoose.Types.ObjectId(), name: 'Pre-wedding Shoot', price: 15000, isActive: true };

// Minimal stand-in for the Service model: honours the _id $in filter.
const FakeService = {
  lastFilter: null,
  async find(filter) {
    this.lastFilter = filter;
    const ids = filter._id.$in.map(String);
    return [svcA, svcB].filter((s) => ids.includes(String(s._id)));
  },
};

const baseBody = {
  customerName: 'Asha',
  email: 'asha@example.com',
  phone: '9999999999',
  eventDate: '2027-02-14',
  eventType: 'Wedding',
  notes: 'Evening event',
};

describe('buildBookingData', () => {
  test('ignores client-sent status, prices and total; recomputes from the Service collection', async () => {
    const data = await buildBookingData(
      {
        ...baseBody,
        status: 'Confirmed',
        totalAmount: 1,
        services: [
          { serviceId: String(svcA._id), name: 'Wedding Package', price: 1 },
          { serviceId: String(svcB._id), name: 'whatever', price: 0 },
        ],
      },
      FakeService
    );
    assert.equal(data.status, 'New');
    assert.equal(data.totalAmount, 60000);
    assert.deepEqual(
      data.services.map((s) => [s.name, s.price]),
      [['Wedding Package', 45000], ['Pre-wedding Shoot', 15000]]
    );
  });

  test('only active services can be booked', async () => {
    await buildBookingData({ ...baseBody, services: [{ serviceId: String(svcA._id) }] }, FakeService);
    assert.deepEqual(FakeService.lastFilter.isActive, { $ne: false });
  });

  test('drops unknown fields', async () => {
    const data = await buildBookingData({ ...baseBody, _id: 'x', createdAt: '2000-01-01', isAdmin: true }, FakeService);
    assert.deepEqual(Object.keys(data).sort(), [
      'customerName', 'email', 'eventDate', 'eventType', 'notes', 'phone', 'services', 'status', 'totalAmount',
    ]);
  });

  test('allows a general inquiry without services (total 0)', async () => {
    const data = await buildBookingData({ ...baseBody, services: [] }, FakeService);
    assert.equal(data.totalAmount, 0);
    assert.deepEqual(data.services, []);
  });

  test('rejects unknown or malformed service ids with 400', async () => {
    await assert.rejects(
      buildBookingData({ ...baseBody, services: [{ serviceId: String(new mongoose.Types.ObjectId()) }] }, FakeService),
      (err) => err.status === 400
    );
    await assert.rejects(
      buildBookingData({ ...baseBody, services: [{ serviceId: { $ne: null } }] }, FakeService),
      (err) => err.status === 400
    );
  });

  test('validates required fields and types', async () => {
    for (const bad of [
      { ...baseBody, customerName: '' },
      { ...baseBody, email: 'not-an-email' },
      { ...baseBody, phone: { $gt: '' } },
      { ...baseBody, eventDate: 'not a date' },
      { ...baseBody, notes: 'x'.repeat(2001) },
    ]) {
      await assert.rejects(buildBookingData(bad, FakeService), (err) => err.status === 400);
    }
  });
});

describe('Booking reference', () => {
  const Booking = require('../models/Booking');

  test('every new booking gets a readable reference before it is saved', async () => {
    const booking = new Booking({ ...baseBody, services: [], totalAmount: 0 });
    await booking.validate();
    assert.match(booking.bookingReference, /^LUM-\d{6}-[0-9A-Z]{4}$/);
  });

  test('keeps an existing reference', async () => {
    const booking = new Booking({ ...baseBody, services: [], totalAmount: 0, bookingReference: 'LUM-261225-AB12' });
    await booking.validate();
    assert.equal(booking.bookingReference, 'LUM-261225-AB12');
  });

  test('reference encodes the booking date', () => {
    assert.match(Booking.newBookingReference(new Date('2026-12-25T10:00:00Z')), /^LUM-261225-/);
  });
});
