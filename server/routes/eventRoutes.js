/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Events Routes (Listing, Likes, Random Event, Deterministic Recommendations)
 */
const express = require('express');
const { body, param } = require('express-validator');
const eventController = require('../controllers/eventController');
const { requireAuth } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth);

router.get('/', eventController.listEvents);
router.get('/random', eventController.getRandomEvent);
router.get('/recommendations/options', eventController.getRecommendationOptions);

router.post(
  '/recommendations',
  [
    body('activityTypes').optional().isArray(),
    body('districts').optional().isArray(),
    body('age')
      .optional({ values: 'null' })
      .custom((v) => {
        if (v === '' || v === null || v === undefined) return true;
        const num = Number(v);
        if (!Number.isFinite(num) || num < 0 || num > 120) {
          throw new Error('Age must be between 0 and 120.');
        }
        return true;
      }),
    body('feePreference')
      .optional()
      .isIn(['any', 'free', 'under50', 'under100'])
      .withMessage('Invalid fee preference.'),
    body('preferredDays')
      .optional()
      .isIn(['any', 'weekday', 'weekend'])
      .withMessage('Invalid schedule preference.'),
  ],
  handleValidationErrors,
  eventController.getRecommendations
);

router.post(
  '/:id/like',
  [param('id').isMongoId().withMessage('Invalid event ID.')],
  handleValidationErrors,
  eventController.toggleEventLike
);

module.exports = router;
