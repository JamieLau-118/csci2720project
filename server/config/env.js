/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members: 
 *
 * Centralized environment configuration loader.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const jwtSecret =
  process.env.JWT_SECRET ||
  (isProduction
    ? ''
    : 'dev-only-insecure-fallback-change-in-env-at-least-32-chars');

if (
  isProduction &&
  (!jwtSecret ||
    jwtSecret.length < 24 ||
    jwtSecret.includes('CHANGE_ME') ||
    jwtSecret.includes('dev-only'))
) {
  throw new Error(
    'FATAL: JWT_SECRET must be set to a strong secret (>=24 chars) in production.'
  );
}

// Never automatically enable console email mode in production
const rawEmailMode = (process.env.EMAIL_MODE || '').trim().toLowerCase();
const emailMode =
  rawEmailMode || (isProduction ? 'smtp' : 'console');

if (isProduction && emailMode === 'console') {
  throw new Error(
    'FATAL: EMAIL_MODE=console is for local development only and is not allowed in production.'
  );
}

const env = {
  nodeEnv,
  isProduction,
  isTest,
  port: Number(process.env.PORT) || 4000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:5173',
  mongodbUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hk_sports_events',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'hk_sports_token',
  cookieSecure:
    process.env.COOKIE_SECURE === 'true' ||
    (isProduction && process.env.COOKIE_SECURE !== 'false'),
  emailMode,
  verificationExpiryMinutes:
    Math.max(1, Number(process.env.EMAIL_VERIFICATION_EXPIRY_MINUTES) || 10),
  verificationResendCooldownSeconds:
    Math.max(
      5,
      Number(process.env.EMAIL_VERIFICATION_RESEND_COOLDOWN_SECONDS) || 60
    ),
  verificationMaxAttempts:
    Math.max(1, Number(process.env.EMAIL_VERIFICATION_MAX_ATTEMPTS) || 5),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from:
      process.env.EMAIL_FROM || 'HK Sports Explorer <no-reply@example.com>',
  },
};

module.exports = env;
