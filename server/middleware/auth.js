/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Authentication & Role-Based Access Control (RBAC) Middleware
 */
const env = require('../config/env');
const User = require('../models/User');
const { verifyAuthToken, clearAuthCookie } = require('../utils/tokens');

async function requireAuth(req, res, next) {
  try {
    let token = req.cookies ? req.cookies[env.cookieName] : null;
    if (!token && req.headers.authorization) {
      const parts = req.headers.authorization.split(' ');
      if (parts.length === 2 && parts[0] === 'Bearer') {
        token = parts[1];
      }
    }

    if (!token) {
      return res.status(401).json({
        error: 'Authentication required. Please log in to continue.',
      });
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch (_err) {
      clearAuthCookie(res);
      return res.status(401).json({
        error: 'Your session is invalid or has expired. Please log in again.',
      });
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({
        error: 'Account no longer exists. Please log in again.',
      });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        error: 'Please verify your email address before accessing this resource.',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Administrator privileges are required for this action.',
    });
  }
  return next();
}

module.exports = { requireAuth, requireAdmin };
