/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Centralized express-validator result checker.
 */
const { validationResult } = require('express-validator');

function handleValidationErrors(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((e) => ({
    field: e.path || e.param || 'unknown',
    message: e.msg,
  }));

  return res.status(400).json({
    error: errors[0]?.message || 'Invalid input provided.',
    validationErrors: errors,
  });
}

module.exports = { handleValidationErrors };
