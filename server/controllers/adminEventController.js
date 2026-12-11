/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Admin Event CRUD Controller
 * Protected by requireAuth + requireAdmin.
 * Updates DatasetMetadata.lastUpdatedAt on every write so the UI always displays
 * the accurate latest modification timestamp required by project-specification-2026.pdf.
 */
const Event = require('../models/Event');
const Location = require('../models/Location');
const EventLike = require('../models/EventLike');
const { escapeRegex, sanitizeText } = require('../utils/sanitize');
const {
  touchDatasetLastUpdated,
  getDatasetMetadata,
} = require('../services/datasetMetaService');

function buildDateTime(dateStr, timeStr, fallbackTime) {
  if (!dateStr) return null;
  const t = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : fallbackTime;
  const parsed = new Date(`${dateStr}T${t}:00+08:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function buildScheduleString({ startDate, endDate, dayOfWeek, startTime, endTime, scheduleDisplay }) {
  if (scheduleDisplay && sanitizeText(scheduleDisplay)) {
    return sanitizeText(scheduleDisplay);
  }
  const parts = [];
  if (startDate && endDate && startDate !== endDate) {
    parts.push(`${startDate} to ${endDate}`);
  } else if (startDate) {
    parts.push(startDate);
  }
  if (dayOfWeek) parts.push(`(${dayOfWeek})`);
  if (startTime && endTime) parts.push(`${startTime}-${endTime}`);
  else if (startTime) parts.push(startTime);
  return parts.join(' ').trim() || 'Schedule TBD';
}

async function listAdminEvents(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const locationId = String(req.query.locationId || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { title: regex },
        { venueName: regex },
        { presenter: regex },
        { activityType: regex },
        { sourceActivityNo: regex },
      ];
    }
    if (locationId) {
      filter.location = locationId;
    }

    const [total, events, locations, meta] = await Promise.all([
      Event.countDocuments(filter),
      Event.find(filter)
        .populate('location', 'name district')
        .sort({ updatedAt: -1, title: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Location.find({}).select('name district').sort({ name: 1 }).lean(),
      getDatasetMetadata(),
    ]);

    return res.status(200).json({
      events,
      locations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminEventById(req, res, next) {
  try {
    const event = await Event.findById(req.params.id)
      .populate('location', 'name district')
      .lean();
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }
    return res.status(200).json({ event });
  } catch (err) {
    return next(err);
  }
}

async function createAdminEvent(req, res, next) {
  try {
    const {
      title,
      locationId,
      description,
      presenter,
      activityType,
      targetGroup,
      minAge,
      maxAge,
      fee,
      quota,
      placesLeft,
      startDate,
      endDate,
      dayOfWeek,
      startTime,
      endTime,
      scheduleDisplay,
    } = req.body;

    const location = await Location.findById(locationId);
    if (!location) {
      return res.status(400).json({ error: 'Selected location does not exist.' });
    }

    if (startDate && endDate && endDate < startDate) {
      return res.status(400).json({
        error: 'End date cannot be earlier than start date.',
      });
    }

    const parsedMinAge =
      minAge !== undefined && minAge !== '' && minAge !== null ? Number(minAge) : null;
    const parsedMaxAge =
      maxAge !== undefined && maxAge !== '' && maxAge !== null ? Number(maxAge) : null;
    if (parsedMinAge !== null && parsedMaxAge !== null && parsedMaxAge < parsedMinAge) {
      return res.status(400).json({
        error: 'Maximum age cannot be less than minimum age.',
      });
    }

    const schedule = buildScheduleString({
      startDate,
      endDate,
      dayOfWeek: sanitizeText(dayOfWeek || ''),
      startTime,
      endTime,
      scheduleDisplay,
    });

    const created = await Event.create({
      title: sanitizeText(title),
      location: location._id,
      venueName: location.name,
      sourceVenueName: location.name,
      matchType: 'manual',
      district: location.district,
      activityType: sanitizeText(activityType || '') || null,
      targetGroup: sanitizeText(targetGroup || '') || null,
      minAge: parsedMinAge,
      maxAge: parsedMaxAge,
      fee: fee !== undefined && fee !== '' && fee !== null ? Number(fee) : null,
      quota: quota !== undefined && quota !== '' && quota !== null ? Number(quota) : null,
      placesLeft:
        placesLeft !== undefined && placesLeft !== '' && placesLeft !== null
          ? Number(placesLeft)
          : null,
      startDate: startDate || null,
      endDate: endDate || null,
      dayOfWeek: sanitizeText(dayOfWeek || '') || null,
      startTime: startTime || null,
      endTime: endTime || null,
      startDateTime: buildDateTime(startDate, startTime, '00:00'),
      endDateTime: buildDateTime(endDate || startDate, endTime, '23:59'),
      scheduleDisplay: schedule,
      description: sanitizeText(description),
      descriptionSource: 'manual',
      presenter:
        sanitizeText(presenter || '') ||
        'Leisure and Cultural Services Department',
    });

    const meta = await touchDatasetLastUpdated(
      `Admin (${req.user.username}) created event "${created.title}"`
    );

    return res.status(201).json({
      message: 'Event created successfully.',
      event: created,
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAdminEvent(req, res, next) {
  try {
    const existing = await Event.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const {
      title,
      locationId,
      description,
      presenter,
      activityType,
      targetGroup,
      minAge,
      maxAge,
      fee,
      quota,
      placesLeft,
      startDate,
      endDate,
      dayOfWeek,
      startTime,
      endTime,
      scheduleDisplay,
    } = req.body;

    if (locationId) {
      const location = await Location.findById(locationId);
      if (!location) {
        return res.status(400).json({ error: 'Selected location does not exist.' });
      }
      existing.location = location._id;
      existing.venueName = location.name;
      existing.district = location.district;
    }

    const nextStartDate = startDate !== undefined ? startDate || null : existing.startDate;
    const nextEndDate = endDate !== undefined ? endDate || null : existing.endDate;
    if (nextStartDate && nextEndDate && nextEndDate < nextStartDate) {
      return res.status(400).json({
        error: 'End date cannot be earlier than start date.',
      });
    }

    const nextMinAge =
      minAge !== undefined
        ? minAge === '' || minAge === null
          ? null
          : Number(minAge)
        : existing.minAge;
    const nextMaxAge =
      maxAge !== undefined
        ? maxAge === '' || maxAge === null
          ? null
          : Number(maxAge)
        : existing.maxAge;
    if (nextMinAge !== null && nextMaxAge !== null && nextMaxAge < nextMinAge) {
      return res.status(400).json({
        error: 'Maximum age cannot be less than minimum age.',
      });
    }

    if (title !== undefined) existing.title = sanitizeText(title);
    if (description !== undefined) {
      existing.description = sanitizeText(description);
      existing.descriptionSource = 'manual';
    }
    if (presenter !== undefined) {
      existing.presenter =
        sanitizeText(presenter) || 'Leisure and Cultural Services Department';
    }
    if (activityType !== undefined) {
      existing.activityType = sanitizeText(activityType) || null;
    }
    if (targetGroup !== undefined) {
      existing.targetGroup = sanitizeText(targetGroup) || null;
    }
    existing.minAge = nextMinAge;
    existing.maxAge = nextMaxAge;

    if (fee !== undefined) {
      existing.fee = fee === '' || fee === null ? null : Number(fee);
    }
    if (quota !== undefined) {
      existing.quota = quota === '' || quota === null ? null : Number(quota);
    }
    if (placesLeft !== undefined) {
      existing.placesLeft =
        placesLeft === '' || placesLeft === null ? null : Number(placesLeft);
    }

    existing.startDate = nextStartDate;
    existing.endDate = nextEndDate;
    if (dayOfWeek !== undefined) {
      existing.dayOfWeek = sanitizeText(dayOfWeek) || null;
    }
    if (startTime !== undefined) existing.startTime = startTime || null;
    if (endTime !== undefined) existing.endTime = endTime || null;

    existing.startDateTime = buildDateTime(
      existing.startDate,
      existing.startTime,
      '00:00'
    );
    existing.endDateTime = buildDateTime(
      existing.endDate || existing.startDate,
      existing.endTime,
      '23:59'
    );

    if (scheduleDisplay !== undefined) {
      existing.scheduleDisplay = buildScheduleString({
        startDate: existing.startDate,
        endDate: existing.endDate,
        dayOfWeek: existing.dayOfWeek,
        startTime: existing.startTime,
        endTime: existing.endTime,
        scheduleDisplay,
      });
    } else {
      existing.scheduleDisplay = buildScheduleString({
        startDate: existing.startDate,
        endDate: existing.endDate,
        dayOfWeek: existing.dayOfWeek,
        startTime: existing.startTime,
        endTime: existing.endTime,
      });
    }

    await existing.save();

    const meta = await touchDatasetLastUpdated(
      `Admin (${req.user.username}) updated event "${existing.title}"`
    );

    return res.status(200).json({
      message: 'Event updated successfully.',
      event: existing,
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteAdminEvent(req, res, next) {
  try {
    const deleted = await Event.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    await EventLike.deleteMany({ event: deleted._id });

    const meta = await touchDatasetLastUpdated(
      `Admin (${req.user.username}) deleted event "${deleted.title}"`
    );

    return res.status(200).json({
      message: `Event "${deleted.title}" deleted successfully.`,
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAdminEvents,
  getAdminEventById,
  createAdminEvent,
  updateAdminEvent,
  deleteAdminEvent,
};
