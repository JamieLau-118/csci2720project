/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Admin Routes (Strictly protected by requireAuth + requireAdmin)
 */
const express = require('express');
const { body, param } = require('express-validator');
const adminEventController = require('../controllers/adminEventController');
const adminUserController = require('../controllers/adminUserController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth, requireAdmin);

// --- Admin Event CRUD ---
router.get('/events', adminEventController.listAdminEvents);

router.get(
  '/events/:id',
  [param('id').isMongoId().withMessage('Invalid event ID.')],
  handleValidationErrors,
  adminEventController.getAdminEventById
);

const eventCreateValidators = [
  body('title')
    .trim()
    .isLength({ min: 2, max: 200 })
    .withMessage('Title must be between 2 and 200 characters.'),
  body('locationId').isMongoId().withMessage('A valid location must be selected.'),
  body('description')
    .trim()
    .isLength({ min: 3, max: 2000 })
    .withMessage('Description must be between 3 and 2000 characters.'),
  body('presenter')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 200 })
    .withMessage('Presenter cannot exceed 200 characters.'),
  body('startDate')
    .optional({ values: 'falsy' })
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Start date must be in YYYY-MM-DD format.'),
  body('endDate')
    .optional({ values: 'falsy' })
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('End date must be in YYYY-MM-DD format.'),
  body('startTime')
    .optional({ values: 'falsy' })
    .matches(/^\d{2}:\d{2}$/)
    .withMessage('Start time must be in HH:mm format.'),
  body('endTime')
    .optional({ values: 'falsy' })
    .matches(/^\d{2}:\d{2}$/)
    .withMessage('End time must be in HH:mm format.'),
  body('fee')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('Fee must be a non-negative number.'),
  body('minAge')
    .optional({ values: 'falsy' })
    .isInt({ min: 0, max: 199 })
    .withMessage('Minimum age must be between 0 and 199.'),
  body('maxAge')
    .optional({ values: 'falsy' })
    .isInt({ min: 0, max: 199 })
    .withMessage('Maximum age must be between 0 and 199.'),
  body('quota')
    .optional({ values: 'falsy' })
    .isInt({ min: 0 })
    .withMessage('Quota must be a non-negative integer.'),
  body('placesLeft')
    .optional({ values: 'falsy' })
    .isInt({ min: 0 })
    .withMessage('Places left must be a non-negative integer.'),
];

router.post(
  '/events',
  eventCreateValidators,
  handleValidationErrors,
  adminEventController.createAdminEvent
);

router.put(
  '/events/:id',
  [
    param('id').isMongoId().withMessage('Invalid event ID.'),
    ...eventCreateValidators.map((v) => v.optional()),
  ],
  handleValidationErrors,
  adminEventController.updateAdminEvent
);

router.delete(
  '/events/:id',
  [param('id').isMongoId().withMessage('Invalid event ID.')],
  handleValidationErrors,
  adminEventController.deleteAdminEvent
);

// --- Admin User CRUD ---
router.get('/users', adminUserController.listAdminUsers);

router.post(
  '/users',
  [
    body('username')
      .trim()
      .isLength({ min: 3, max: 30 })
      .withMessage('Username must be between 3 and 30 characters.')
      .matches(/^[a-zA-Z0-9_.-]+$/)
      .withMessage(
        'Username may only contain letters, numbers, underscores, hyphens, and periods.'
      ),
    body('password')
      .isLength({ min: 8, max: 128 })
      .withMessage('Password must be at least 8 characters long.'),
    body('email')
      .optional({ values: 'falsy' })
      .trim()
      .isEmail()
      .withMessage('Email must be valid if provided.')
      .normalizeEmail(),
    body('emailVerified').optional().isBoolean(),
  ],
  handleValidationErrors,
  adminUserController.createAdminUser
);

router.put(
  '/users/:id',
  [
    param('id').isMongoId().withMessage('Invalid user ID.'),
    body('username')
      .optional()
      .trim()
      .isLength({ min: 3, max: 30 })
      .withMessage('Username must be between 3 and 30 characters.')
      .matches(/^[a-zA-Z0-9_.-]+$/)
      .withMessage(
        'Username may only contain letters, numbers, underscores, hyphens, and periods.'
      ),
    body('password')
      .optional({ values: 'falsy' })
      .isLength({ min: 8, max: 128 })
      .withMessage('New password must be at least 8 characters long.'),
    body('email')
      .optional({ values: 'falsy' })
      .trim()
      .isEmail()
      .withMessage('Email must be valid if provided.')
      .normalizeEmail(),
    body('emailVerified').optional().isBoolean(),
  ],
  handleValidationErrors,
  adminUserController.updateAdminUser
);

router.delete(
  '/users/:id',
  [param('id').isMongoId().withMessage('Invalid user ID.')],
  handleValidationErrors,
  adminUserController.deleteAdminUser
);

module.exports = router;
