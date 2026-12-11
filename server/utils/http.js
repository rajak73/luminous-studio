// Map errors to safe HTTP responses: validation/cast errors are the caller's
// fault (400, with the validation message); anything else is logged and
// answered with a generic 500 so internals are not exposed.
const sendError = (res, err) => {
  if (err && (err.name === 'ValidationError' || err.name === 'CastError')) {
    return res.status(400).json({ message: err.message });
  }
  if (err && err.status && err.status < 500) {
    return res.status(err.status).json({ message: err.message });
  }
  console.error(err);
  return res.status(500).json({ message: 'Server error' });
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

module.exports = { sendError, escapeHtml };
