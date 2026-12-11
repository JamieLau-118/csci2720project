/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Centralized Express Error Handler.
 */
const env = require('../config/env');

function errorHandler(err, _req, res, _next) {
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid resource identifier format.',
    });
  }

  if (err && err.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = fields.length > 0 ? fields.join(', ') : 'field';
    return res.status(409).json({
      error: `A record with that ${fieldLabel} already exists.`,
    });
  }

  if (err && err.name === 'ValidationError') {
    const firstMsg = Object.values(err.errors || {})[0]?.message;
    return res.status(400).json({
      error: firstMsg || 'Validation failed.',
    });
  }

  const statusCode = err && err.statusCode ? err.statusCode : 500;
  if (!env.isTest && statusCode >= 500) {
    console.error('[ServerError]', err);
  }

  return res.status(statusCode).json({
    error:
      statusCode >= 500 && env.isProduction
        ? 'An unexpected internal server error occurred.'
        : err.message || 'An unexpected error occurred.',
  });
}

module.exports = { errorHandler };
