/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Rate Limiting Middleware (login, signup, verification, and general API).
 */
const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const testMultiplier = env.isTest ? 20 : 1;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25 * testMultiplier,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please try again later.',
  },
});

const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20 * testMultiplier,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many verification attempts. Please wait before trying again.',
  },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300 * testMultiplier,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please slow down and try again shortly.',
  },
});

module.exports = {
  authLimiter,
  verificationLimiter,
  apiLimiter,
};
