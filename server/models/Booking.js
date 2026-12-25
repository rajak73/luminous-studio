const mongoose = require('mongoose');

// Short reference a customer can read out on the phone, e.g. LUM-261225-7K3Q.
const newBookingReference = (date = new Date()) =>
  `LUM-${date.toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0')}`;

const BookingSchema = new mongoose.Schema({
  bookingReference: { type: String, unique: true, sparse: true },
  customerName: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, required: true },
  eventDate: { type: Date, required: true },
  eventType: { type: String, default: '' },
  services: [{
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
    name: String,
    price: Number
  }],
  notes: { type: String, default: '' },
  totalAmount: { type: Number, required: true },
  status: {
    type: String,
    enum: ['New', 'Contacted', 'Confirmed', 'Completed', 'Cancelled'],
    default: 'New'
  }
}, { timestamps: true });

BookingSchema.pre('validate', function () {
  if (!this.bookingReference) this.bookingReference = newBookingReference();
});

module.exports = mongoose.model('Booking', BookingSchema);
module.exports.newBookingReference = newBookingReference;
