/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Favourites Controller
 * Persists deduplicated favourite location IDs in MongoDB ($addToSet / $pull).
 */
const User = require('../models/User');
const Location = require('../models/Location');
const Event = require('../models/Event');
const { calculateHaversineKm } = require('../utils/haversine');

async function getFavourites(req, res, next) {
  try {
    const user = await User.findById(req.user._id)
      .populate('favourites')
      .lean();

    const validFavs = (user?.favourites || []).filter(Boolean);
    const favIds = validFavs.map((loc) => loc._id);

    const eventCounts = await Event.aggregate([
      { $match: { location: { $in: favIds } } },
      { $group: { _id: '$location', eventCount: { $sum: 1 } } },
    ]);
    const countMap = new Map(eventCounts.map((c) => [String(c._id), c.eventCount]));

    const lat =
      req.query.lat !== undefined && req.query.lat !== ''
        ? Number(req.query.lat)
        : null;
    const lng =
      req.query.lng !== undefined && req.query.lng !== ''
        ? Number(req.query.lng)
        : null;
    const hasCoords =
      lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng);

    const favourites = validFavs
      .map((loc) => ({
        ...loc,
        eventCount: countMap.get(String(loc._id)) || 0,
        distanceKm: hasCoords
          ? calculateHaversineKm(lat, lng, loc.latitude, loc.longitude)
          : null,
        isFavourite: true,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return res.status(200).json({ favourites });
  } catch (err) {
    return next(err);
  }
}

async function addFavourite(req, res, next) {
  try {
    const { locationId } = req.params;
    const location = await Location.findById(locationId).lean();
    if (!location) {
      return res.status(404).json({ error: 'Location not found.' });
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $addToSet: { favourites: location._id } },
      { new: true }
    ).lean();

    return res.status(200).json({
      message: `${location.name} added to your favourites.`,
      favourites: updated.favourites,
    });
  } catch (err) {
    return next(err);
  }
}

async function removeFavourite(req, res, next) {
  try {
    const { locationId } = req.params;
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $pull: { favourites: locationId } },
      { new: true }
    ).lean();

    return res.status(200).json({
      message: 'Removed from your favourites.',
      favourites: updated.favourites,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getFavourites,
  addFavourite,
  removeFavourite,
};
