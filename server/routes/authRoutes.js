/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Authentication & Email Verification Routes
 */
const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { authLimiter, verificationLimiter } = require('../middleware/rateLimiters');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/signup',
  authLimiter,
  [
    body('username')
      .trim()
      .isLength({ min: 3, max: 30 })
      .withMessage('Username must be between 3 and 30 characters.')
      .matches(/^[a-zA-Z0-9_.-]+$/)
      .withMessage(
        'Username may only contain letters, numbers, underscores, hyphens, and periods.'
      ),
    body('email')
      .trim()
      .isEmail()
      .withMessage('Please provide a valid email address.')
      .normalizeEmail(),
    body('password')
      .isLength({ min: 8, max: 128 })
      .withMessage('Password must be at least 8 characters long.'),
    body('confirmPassword').custom((val, { req }) => {
      if (val !== req.body.password) {
        throw new Error('Password confirmation does not match.');
      }
      return true;
    }),
  ],
  handleValidationErrors,
  authController.signup
);

router.post(
  '/verify-email',
  verificationLimiter,
  [
    body('email')
      .trim()
      .isEmail()
      .withMessage('Valid email address is required.')
      .normalizeEmail(),
    body('code')
      .trim()
      .matches(/^\d{6}$/)
      .withMessage('Verification code must be a 6-digit number.'),
  ],
  handleValidationErrors,
  authController.verifyEmail
);

router.post(
  '/resend-code',
  verificationLimiter,
  [
    body('email')
      .trim()
      .isEmail()
      .withMessage('Valid email address is required.')
      .normalizeEmail(),
  ],
  handleValidationErrors,
  authController.resendVerificationCode
);

router.post(
  '/restart-signup',
  authLimiter,
  [
    body('email')
      .trim()
      .isEmail()
      .withMessage('Valid email address is required.')
      .normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required to confirm.'),
  ],
  handleValidationErrors,
  authController.restartSignup
);

router.post(
  '/login',
  authLimiter,
  [
    body('username').trim().notEmpty().withMessage('Username is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  handleValidationErrors,
  authController.login
);

router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);

module.exports = router;
