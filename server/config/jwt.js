// The JWT secret must come from the environment. A hard-coded fallback would
// let anyone who has read the source code forge admin tokens.
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }
  return secret;
};

module.exports = { getJwtSecret };
