const jwt = require('jsonwebtoken');

function getEnv(name) {
  const val = process.env[name];
  if (!val) {
    throw new Error(`${name} is not set. Ensure dotenv.config() runs before requiring jwt utils.`);
  }
  return val;
}

function createAccessToken(payload) {
  const secret = getEnv('JWT_SECRET');
  return jwt.sign(payload, secret, { expiresIn: '15m' });
}

function createRefreshToken(payload) {
  const secret = getEnv('JWT_REFRESH_SECRET');
  return jwt.sign(payload, secret, { expiresIn: '7d' });
}

function verifyAccessToken(token) {
  const secret = getEnv('JWT_SECRET');
  return jwt.verify(token, secret);
}

module.exports = { createAccessToken, createRefreshToken, verifyAccessToken };
