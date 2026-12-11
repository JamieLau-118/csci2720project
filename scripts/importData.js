/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members: 
 *
 * Idempotent MongoDB Dataset Importer
 * Imports processed locations and events into local MongoDB using upserts,
 * preventing duplicate records across repeated runs.
 * Supports optional "--reset" flag to clear previously imported official records
 * before re-importing.
 */
const fs = require('fs');
const path = require('path');
const { connectDB, disconnectDB } = require('../server/config/db');
const Location = require('../server/models/Location');
const Event = require('../server/models/Event');
const DatasetMetadata = require('../server/models/DatasetMetadata');
const { validateCoordinates } = require('./preprocessData');

const PROCESSED_DIR = path.resolve(__dirname, '..', 'data', 'processed');
const LOCATIONS_PATH = path.join(PROCESSED_DIR, 'locations.json');
const EVENTS_PATH = path.join(PROCESSED_DIR, 'events.json');
const SUMMARY_PATH = path.join(PROCESSED_DIR, 'dataset-summary.json');

async function importData(options = {}) {
  const shouldReset = Boolean(options.reset);

  if (!fs.existsSync(LOCATIONS_PATH) || !fs.existsSync(EVENTS_PATH)) {
    throw new Error(
      `Processed dataset files not found in ${PROCESSED_DIR}. Run "npm run data:download" and "npm run data:preprocess" first.`
    );
  }

  let locations;
  let events;
  let summary = null;
  try {
    locations = JSON.parse(fs.readFileSync(LOCATIONS_PATH, 'utf8'));
    events = JSON.parse(fs.readFileSync(EVENTS_PATH, 'utf8'));
    if (fs.existsSync(SUMMARY_PATH)) {
      summary = JSON.parse(fs.readFileSync(SUMMARY_PATH, 'utf8'));
    }
  } catch (err) {
    throw new Error(`Failed to parse processed JSON files: ${err.message}`);
  }

  if (!Array.isArray(locations) || locations.length === 0) {
    throw new Error('Processed locations.json is empty or malformed.');
  }
  if (!Array.isArray(events) || events.length === 0) {
    throw new Error('Processed events.json is empty or malformed.');
  }

  // Validate all location coordinates before writing to MongoDB
  for (const loc of locations) {
    const check = validateCoordinates(loc.latitude, loc.longitude);
    if (!check.valid) {
      throw new Error(
        `Invalid coordinates for location "${loc.name}": ${check.reason}`
      );
    }
  }

  await connectDB();
  const importedAt = new Date();

  if (shouldReset) {
    console.log('[data:import] --reset specified: clearing existing events & locations...');
    await Event.deleteMany({});
    await Location.deleteMany({});
  }

  const locationIdByName = new Map();
  let locationsUpserted = 0;

  for (const loc of locations) {
    const doc = await Location.findOneAndUpdate(
      { name: loc.name },
      {
        $set: {
          name: loc.name,
          normalizedName: loc.normalizedName,
          district: loc.district,
          sourceDistrict: loc.sourceDistrict || null,
          address: loc.address || null,
          latitude: loc.latitude,
          longitude: loc.longitude,
          facilityTypes: Array.isArray(loc.facilityTypes) ? loc.facilityTypes : [],
          openingHours: loc.openingHours || null,
          telephone: loc.telephone || null,
          website: loc.website || null,
          sourceObjectId: loc.sourceObjectId ?? null,
          sourceLastUpdate: loc.sourceLastUpdate ? new Date(loc.sourceLastUpdate) : null,
          importedAt,
        },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    locationIdByName.set(doc.name, doc._id);
    locationsUpserted += 1;
  }

  let eventsUpserted = 0;
  let eventsSkipped = 0;

  for (const ev of events) {
    const locationId = locationIdByName.get(ev.venueName);
    if (!locationId) {
      eventsSkipped += 1;
      continue;
    }

    const filter = ev.sourceActivityNo
      ? { sourceActivityNo: ev.sourceActivityNo }
      : {
          title: ev.title,
          location: locationId,
          scheduleDisplay: ev.scheduleDisplay,
        };

    await Event.findOneAndUpdate(
      filter,
      {
        $set: {
          sourceActivityNo: ev.sourceActivityNo || undefined,
          title: ev.title,
          location: locationId,
          venueName: ev.venueName,
          sourceVenueName: ev.sourceVenueName || ev.venueName,
          matchType: ev.matchType || 'exact',
          district: ev.district,
          activityType: ev.activityType || null,
          targetGroup: ev.targetGroup || null,
          minAge: ev.minAge ?? null,
          maxAge: ev.maxAge ?? null,
          fee: ev.fee ?? null,
          quota: ev.quota ?? null,
          placesLeft: ev.placesLeft ?? null,
          enrolMethod: ev.enrolMethod || null,
          startDate: ev.startDate || null,
          endDate: ev.endDate || null,
          dayOfWeek: ev.dayOfWeek || null,
          startTime: ev.startTime || null,
          endTime: ev.endTime || null,
          startDateTime: ev.startDateTime ? new Date(ev.startDateTime) : null,
          endDateTime: ev.endDateTime ? new Date(ev.endDateTime) : null,
          scheduleDisplay: ev.scheduleDisplay,
          description: ev.description,
          descriptionSource: ev.descriptionSource || 'constructed',
          presenter: ev.presenter || 'Leisure and Cultural Services Department',
          sourceUrl: ev.sourceUrl || null,
        },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    eventsUpserted += 1;
  }

  const totalLocationsInDb = await Location.countDocuments();
  const totalEventsInDb = await Event.countDocuments();

  await DatasetMetadata.findOneAndUpdate(
    { key: 'primary' },
    {
      $set: {
        lastUpdatedAt: importedAt,
        lastUpdatedReason: 'Dataset imported from official LCSD/CSDI processed files',
        lastImportedAt: importedAt,
        datasetRetrievedAt: summary?.retrievedAt
          ? new Date(summary.retrievedAt)
          : null,
        locationCount: totalLocationsInDb,
        eventCount: totalEventsInDb,
        sources: summary?.sources || {},
        attribution:
          'Data provided by the Leisure and Cultural Services Department (LCSD) and CSDI Portal via DATA.GOV.HK.',
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  console.log('[data:import] MongoDB import succeeded:');
  console.log(`  - Locations upserted: ${locationsUpserted} (DB total: ${totalLocationsInDb})`);
  console.log(
    `  - Events upserted:    ${eventsUpserted} (skipped: ${eventsSkipped}, DB total: ${totalEventsInDb})`
  );
  console.log(`  - Dataset lastUpdatedAt: ${importedAt.toISOString()}`);

  return {
    locationsUpserted,
    eventsUpserted,
    eventsSkipped,
    totalLocationsInDb,
    totalEventsInDb,
    importedAt,
  };
}

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  importData({ reset })
    .then(() => disconnectDB())
    .catch(async (err) => {
      console.error(`[data:import] Error: ${err.message}`);
      await disconnectDB();
      process.exit(1);
    });
}

module.exports = { importData };
