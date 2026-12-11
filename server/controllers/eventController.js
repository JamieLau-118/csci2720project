/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Events Controller (Event listing, Likes, Random Event Picker, Recommendations)
 */
const Event = require('../models/Event');
const EventLike = require('../models/EventLike');
const { escapeRegex } = require('../utils/sanitize');
const { getDatasetMetadata } = require('../services/datasetMetaService');
const { scoreAndRecommendEvents } = require('../services/recommendationService');

async function attachLikeMetadata(events, userId) {
  if (!events.length) return [];
  const ids = events.map((e) => e._id);

  const [counts, userLikes] = await Promise.all([
    EventLike.aggregate([
      { $match: { event: { $in: ids } } },
      { $group: { _id: '$event', count: { $sum: 1 } } },
    ]),
    EventLike.find({ user: userId, event: { $in: ids } })
      .select('event')
      .lean(),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  const likedSet = new Set(userLikes.map((l) => String(l.event)));

  return events.map((ev) => ({
    ...ev,
    likeCount: countMap.get(String(ev._id)) || 0,
    likedByMe: likedSet.has(String(ev._id)),
  }));
}

async function listEvents(req, res, next) {
  try {
    const keyword = String(req.query.keyword || '').trim();
    const district = String(req.query.district || '').trim();
    const activityType = String(req.query.activityType || '').trim();
    const locationId = String(req.query.locationId || '').trim();
    const feePreference = String(req.query.feePreference || 'any');
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const sortBy = String(req.query.sortBy || 'startDateTime');
    const sortOrder = String(req.query.sortOrder || 'asc') === 'desc' ? -1 : 1;

    const filter = {};
    if (keyword) {
      const regex = new RegExp(escapeRegex(keyword), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { venueName: regex },
        { activityType: regex },
        { targetGroup: regex },
      ];
    }
    if (district) {
      filter.district = district;
    }
    if (activityType) {
      filter.activityType = activityType;
    }
    if (locationId) {
      filter.location = locationId;
    }
    if (feePreference === 'free') {
      filter.fee = 0;
    } else if (feePreference === 'under50') {
      filter.fee = { $lte: 50 };
    } else if (feePreference === 'under100') {
      filter.fee = { $lte: 100 };
    }

    const sortSpec =
      sortBy === 'title'
        ? { title: sortOrder }
        : sortBy === 'fee'
          ? { fee: sortOrder, title: 1 }
          : { startDateTime: sortOrder, title: 1 };

    const [total, rawEvents, districts, activityTypes, meta] = await Promise.all([
      Event.countDocuments(filter),
      Event.find(filter)
        .populate('location', 'name district latitude longitude')
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Event.distinct('district'),
      Event.distinct('activityType'),
      getDatasetMetadata(),
    ]);

    const events = await attachLikeMetadata(rawEvents, req.user._id);

    return res.status(200).json({
      events,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      facets: {
        districts: districts.filter(Boolean).sort(),
        activityTypes: activityTypes.filter(Boolean).sort(),
      },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleEventLike(req, res, next) {
  try {
    const event = await Event.findById(req.params.id).lean();
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const existing = await EventLike.findOne({
      user: req.user._id,
      event: event._id,
    });

    let liked;
    if (existing) {
      await EventLike.deleteOne({ _id: existing._id });
      liked = false;
    } else {
      try {
        await EventLike.create({
          user: req.user._id,
          event: event._id,
        });
      } catch (dupErr) {
        // Ignore duplicate key race condition; like already exists
        if (dupErr.code !== 11000) throw dupErr;
      }
      liked = true;
    }

    const likeCount = await EventLike.countDocuments({ event: event._id });
    return res.status(200).json({
      eventId: event._id,
      liked,
      likeCount,
    });
  } catch (err) {
    return next(err);
  }
}

async function getRandomEvent(req, res, next) {
  try {
    const excludeId = req.query.excludeId ? String(req.query.excludeId) : null;

    // Ensure only valid stored events linked to an existing Location are sampled
    const pipeline = [
      {
        $lookup: {
          from: 'locations',
          localField: 'location',
          foreignField: '_id',
          as: 'locationDoc',
        },
      },
      { $match: { 'locationDoc.0': { $exists: true } } },
    ];

    if (excludeId && /^[0-9a-fA-F]{24}$/.test(excludeId)) {
      const mongoose = require('mongoose');
      const count = await Event.countDocuments();
      if (count > 1) {
        pipeline.push({
          $match: { _id: { $ne: new mongoose.Types.ObjectId(excludeId) } },
        });
      }
    }

    pipeline.push({ $sample: { size: 1 } });

    const sampled = await Event.aggregate(pipeline);
    if (!sampled.length) {
      return res.status(404).json({
        error: 'No valid events are currently stored in the database.',
      });
    }

    const doc = sampled[0];
    const locationDoc = doc.locationDoc[0];
    const formatted = {
      ...doc,
      location: {
        _id: locationDoc._id,
        name: locationDoc.name,
        district: locationDoc.district,
        latitude: locationDoc.latitude,
        longitude: locationDoc.longitude,
        address: locationDoc.address,
      },
    };
    delete formatted.locationDoc;

    const [enriched] = await attachLikeMetadata([formatted], req.user._id);

    return res.status(200).json({ event: enriched });
  } catch (err) {
    return next(err);
  }
}

async function getRecommendations(req, res, next) {
  try {
    const {
      activityTypes = [],
      districts = [],
      age = null,
      feePreference = 'any',
      preferredDays = 'any',
      limit = 12,
    } = req.body || {};

    const clampedLimit = Math.min(25, Math.max(1, Number(limit) || 12));

    const allEvents = await Event.find({})
      .populate('location', 'name district latitude longitude address')
      .lean();

    const validEvents = allEvents.filter((ev) => ev.location);
    const result = scoreAndRecommendEvents(
      validEvents,
      { activityTypes, districts, age, feePreference, preferredDays },
      clampedLimit
    );

    const rawRecommendedEvents = result.recommendations.map((r) => r.event);
    const withLikes = await attachLikeMetadata(rawRecommendedEvents, req.user._id);
    const likeById = new Map(withLikes.map((e) => [String(e._id), e]));

    const recommendations = result.recommendations.map((item) => ({
      ...item,
      event: likeById.get(String(item.event._id)) || item.event,
    }));

    return res.status(200).json({
      criteriaUsed: result.criteriaUsed,
      totalCandidatesEvaluated: result.totalCandidatesEvaluated,
      totalMatches: result.totalMatches,
      recommendations,
    });
  } catch (err) {
    return next(err);
  }
}

async function getRecommendationOptions(_req, res, next) {
  try {
    const [districts, activityTypes] = await Promise.all([
      Event.distinct('district'),
      Event.distinct('activityType'),
    ]);
    return res.status(200).json({
      districts: districts.filter(Boolean).sort(),
      activityTypes: activityTypes.filter(Boolean).sort(),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listEvents,
  toggleEventLike,
  getRandomEvent,
  getRecommendations,
  getRecommendationOptions,
};
