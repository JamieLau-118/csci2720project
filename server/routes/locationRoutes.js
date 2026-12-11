/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Locations & Comments Routes (Protected)
 */
const express = require('express');
const { body, param } = require('express-validator');
const locationController = require('../controllers/locationController');
const { requireAuth } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth);

router.get('/', locationController.listLocations);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid location ID.')],
  handleValidationErrors,
  locationController.getLocationById
);

router.post(
  '/:id/comments',
  [
    param('id').isMongoId().withMessage('Invalid location ID.'),
    body('content')
      .trim()
      .isLength({ min: 1, max: 1000 })
      .withMessage('Comment must be between 1 and 1000 characters.'),
  ],
  handleValidationErrors,
  locationController.addComment
);

module.exports = router;
