/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Locations & Comments Controller
 * Reads strictly from local MongoDB (no live government API fetches at runtime).
 */
const Location = require('../models/Location');
const Event = require('../models/Event');
const Comment = require('../models/Comment');
const EventLike = require('../models/EventLike');
const { calculateHaversineKm } = require('../utils/haversine');
const { sanitizeText } = require('../utils/sanitize');
const { getDatasetMetadata } = require('../services/datasetMetaService');

async function listLocations(req, res, next) {
  try {
    const keyword = String(req.query.keyword || '')
      .trim()
      .toLowerCase();
    const district = String(req.query.district || '').trim();
    const sortBy = String(req.query.sortBy || 'name');
    const sortOrder = String(req.query.sortOrder || 'asc') === 'desc' ? 'desc' : 'asc';

    const latParam =
      req.query.lat !== undefined && req.query.lat !== ''
        ? Number(req.query.lat)
        : null;
    const lngParam =
      req.query.lng !== undefined && req.query.lng !== ''
        ? Number(req.query.lng)
        : null;
    const maxDistanceParam =
      req.query.maxDistance !== undefined && req.query.maxDistance !== ''
        ? Number(req.query.maxDistance)
        : null;

    const hasUserCoords =
      latParam !== null &&
      lngParam !== null &&
      Number.isFinite(latParam) &&
      Number.isFinite(lngParam) &&
      latParam >= -90 &&
      latParam <= 90 &&
      lngParam >= -180 &&
      lngParam <= 180;

    const [allLocations, eventStats, meta] = await Promise.all([
      Location.find({}).lean(),
      Event.aggregate([
        {
          $group: {
            _id: '$location',
            eventCount: { $sum: 1 },
            sampleTitles: { $push: '$title' },
            activityTypes: { $addToSet: '$activityType' },
          },
        },
      ]),
      getDatasetMetadata(),
    ]);

    const statsMap = new Map();
    for (const stat of eventStats) {
      statsMap.set(String(stat._id), stat);
    }

    const favouriteSet = new Set(
      (req.user.favourites || []).map((id) => String(id))
    );

    const allDistricts = Array.from(
      new Set(allLocations.map((l) => l.district).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    let enriched = allLocations.map((loc) => {
      const stat = statsMap.get(String(loc._id));
      const eventCount = stat ? stat.eventCount : 0;
      const activityTypes = stat
        ? stat.activityTypes.filter(Boolean).sort()
        : [];
      const distanceKm = hasUserCoords
        ? calculateHaversineKm(latParam, lngParam, loc.latitude, loc.longitude)
        : null;

      return {
        ...loc,
        eventCount,
        activityTypes,
        distanceKm,
        isFavourite: favouriteSet.has(String(loc._id)),
        _searchEventTitles: stat ? stat.sampleTitles : [],
      };
    });

    if (district) {
      enriched = enriched.filter(
        (loc) => loc.district.toLowerCase() === district.toLowerCase()
      );
    }

    if (keyword) {
      enriched = enriched.filter((loc) => {
        const haystacks = [
          loc.name,
          loc.district,
          loc.address || '',
          ...(loc.facilityTypes || []),
          ...(loc.activityTypes || []),
          ...(loc._searchEventTitles || []),
        ];
        return haystacks.some((h) => String(h).toLowerCase().includes(keyword));
      });
    }

    if (
      hasUserCoords &&
      maxDistanceParam !== null &&
      Number.isFinite(maxDistanceParam) &&
      maxDistanceParam > 0
    ) {
      enriched = enriched.filter(
        (loc) => loc.distanceKm !== null && loc.distanceKm <= maxDistanceParam
      );
    }

    const multiplier = sortOrder === 'desc' ? -1 : 1;
    enriched.sort((a, b) => {
      if (sortBy === 'eventCount') {
        if (a.eventCount !== b.eventCount) {
          return (a.eventCount - b.eventCount) * multiplier;
        }
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'distance') {
        if (a.distanceKm === null && b.distanceKm === null) {
          return a.name.localeCompare(b.name);
        }
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        if (a.distanceKm !== b.distanceKm) {
          return (a.distanceKm - b.distanceKm) * multiplier;
        }
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name) * multiplier;
    });

    const cleaned = enriched.map(({ _searchEventTitles, ...rest }) => rest);

    return res.status(200).json({
      locations: cleaned,
      total: cleaned.length,
      districts: allDistricts,
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function getLocationById(req, res, next) {
  try {
    const location = await Location.findById(req.params.id).lean();
    if (!location) {
      return res.status(404).json({ error: 'Location not found.' });
    }

    const [events, comments, meta] = await Promise.all([
      Event.find({ location: location._id })
        .sort({ startDateTime: 1, title: 1 })
        .lean(),
      Comment.find({ location: location._id })
        .populate('user', 'username role')
        .sort({ createdAt: -1 })
        .lean(),
      getDatasetMetadata(),
    ]);

    const eventIds = events.map((e) => e._id);
    const [likeAgg, userLikes] = await Promise.all([
      EventLike.aggregate([
        { $match: { event: { $in: eventIds } } },
        { $group: { _id: '$event', count: { $sum: 1 } } },
      ]),
      EventLike.find({ user: req.user._id, event: { $in: eventIds } })
        .select('event')
        .lean(),
    ]);

    const likeCountMap = new Map(likeAgg.map((l) => [String(l._id), l.count]));
    const userLikedSet = new Set(userLikes.map((l) => String(l.event)));

    const enrichedEvents = events.map((ev) => ({
      ...ev,
      likeCount: likeCountMap.get(String(ev._id)) || 0,
      likedByMe: userLikedSet.has(String(ev._id)),
    }));

    const isFavourite = (req.user.favourites || []).some(
      (id) => String(id) === String(location._id)
    );

    const formattedComments = comments.map((c) => ({
      _id: c._id,
      content: c.content,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      author: {
        id: c.user?._id || null,
        username: c.user?.username || 'Deleted user',
        role: c.user?.role || 'user',
      },
    }));

    return res.status(200).json({
      location: {
        ...location,
        eventCount: enrichedEvents.length,
        isFavourite,
      },
      events: enrichedEvents,
      comments: formattedComments,
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function addComment(req, res, next) {
  try {
    const location = await Location.findById(req.params.id).lean();
    if (!location) {
      return res.status(404).json({ error: 'Location not found.' });
    }

    const content = sanitizeText(req.body.content);
    if (!content) {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }

    const comment = await Comment.create({
      user: req.user._id,
      location: location._id,
      content,
    });

    return res.status(201).json({
      message: 'Comment posted.',
      comment: {
        _id: comment._id,
        content: comment.content,
        createdAt: comment.createdAt,
        updatedAt: comment.updatedAt,
        author: {
          id: req.user._id,
          username: req.user.username,
          role: req.user.role,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listLocations,
  getLocationById,
  addComment,
};
