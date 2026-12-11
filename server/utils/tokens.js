/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Cryptographic OTP generation/hashing and JWT cookie helpers.
 */
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Generates a cryptographically secure 6-digit numeric verification code.
 */
function generateVerificationCode() {
  return crypto.randomInt(0, 1000000).toString().padStart(6, '0');
}

/**
 * Hashes a verification code with HMAC-SHA256 bound to the user ID.
 */
function hashVerificationCode(code, userId) {
  return crypto
    .createHmac('sha256', env.jwtSecret)
    .update(`${String(userId)}:${String(code).trim()}`)
    .digest('hex');
}

/**
 * Constant-time comparison of a candidate code against a stored code hash.
 */
function verifyVerificationCode(code, userId, storedHash) {
  const candidateHash = hashVerificationCode(code, userId);
  const bufA = Buffer.from(candidateHash, 'hex');
  const bufB = Buffer.from(String(storedHash || ''), 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function verifyAuthToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

function setAuthCookie(res, token) {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: SEVEN_DAYS_MS,
    path: '/',
  });
}

function clearAuthCookie(res) {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
}

module.exports = {
  generateVerificationCode,
  hashVerificationCode,
  verifyVerificationCode,
  signAuthToken,
  verifyAuthToken,
  setAuthCookie,
  clearAuthCookie,
};
