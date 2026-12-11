/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Dataset Metadata Service
 * Maintains the lastUpdatedAt timestamp displayed in the UI
 * (updated on dataset import and on every admin mutation to events/locations).
 */
const DatasetMetadata = require('../models/DatasetMetadata');
const Location = require('../models/Location');
const Event = require('../models/Event');

async function touchDatasetLastUpdated(reason = 'Dataset updated by administrator') {
  const [locationCount, eventCount] = await Promise.all([
    Location.countDocuments(),
    Event.countDocuments(),
  ]);

  const now = new Date();
  return DatasetMetadata.findOneAndUpdate(
    { key: 'primary' },
    {
      $set: {
        lastUpdatedAt: now,
        lastUpdatedReason: reason,
        locationCount,
        eventCount,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function getDatasetMetadata() {
  let meta = await DatasetMetadata.findOne({ key: 'primary' }).lean();
  if (!meta) {
    const [locationCount, eventCount] = await Promise.all([
      Location.countDocuments(),
      Event.countDocuments(),
    ]);
    meta = {
      key: 'primary',
      lastUpdatedAt: null,
      lastUpdatedReason: 'No dataset import recorded yet',
      lastImportedAt: null,
      datasetRetrievedAt: null,
      locationCount,
      eventCount,
      attribution:
        'Data provided by the Leisure and Cultural Services Department (LCSD) and CSDI Portal via DATA.GOV.HK.',
    };
  }
  return meta;
}

module.exports = {
  touchDatasetLastUpdated,
  getDatasetMetadata,
};
