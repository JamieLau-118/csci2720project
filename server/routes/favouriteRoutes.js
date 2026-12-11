/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Favourites Routes (Protected)
 */
const express = require('express');
const { param } = require('express-validator');
const favouriteController = require('../controllers/favouriteController');
const { requireAuth } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth);

router.get('/', favouriteController.getFavourites);

router.post(
  '/:locationId',
  [param('locationId').isMongoId().withMessage('Invalid location ID.')],
  handleValidationErrors,
  favouriteController.addFavourite
);

router.delete(
  '/:locationId',
  [param('locationId').isMongoId().withMessage('Invalid location ID.')],
  handleValidationErrors,
  favouriteController.removeFavourite
);

module.exports = router;
