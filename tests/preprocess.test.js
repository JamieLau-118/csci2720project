/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Unit Tests: Dataset Preprocessing, Venue Matching, and Description Builder
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeVenueName,
  validateCoordinates,
  buildDescription,
  preprocessDatasets,
  DEFAULT_PRESENTER,
} = require('../scripts/preprocessData');

test('normalizeVenueName normalizes casing, punctuation, and ampersands deterministically', () => {
  assert.equal(
    normalizeVenueName('  Sheung Wan  Sports Centre '),
    'sheung wan sports centre'
  );
  assert.equal(
    normalizeVenueName('Smithfield & Kennedy-Town Sports Centre.'),
    'smithfield and kennedy town sports centre'
  );
});

test('validateCoordinates accepts Hong Kong coordinates and rejects invalid values', () => {
  assert.equal(validateCoordinates(22.286003, 114.149626).valid, true);
  assert.equal(validateCoordinates(0, 0).valid, false);
  assert.equal(validateCoordinates(NaN, 114.15).valid, false);
  assert.equal(validateCoordinates(95, 114.15).valid, false);
});

test('buildDescription uses EN_NOTES when present and builds factual description when empty', () => {
  const withNotes = buildDescription({
    EN_NOTES: 'Bring indoor non-marking court shoes.',
    EN_ACT_TYPE_NAME: 'Badminton',
  });
  assert.equal(withNotes.descriptionSource, 'EN_NOTES');
  assert.equal(withNotes.description, 'Bring indoor non-marking court shoes.');

  const withoutNotes = buildDescription({
    EN_NOTES: null,
    EN_ACT_TYPE_NAME: 'Yoga',
    EN_TARGET_GRP: 'General Public',
    MIN_AGE: 18,
    MAX_AGE: 199,
    FEE: 0,
    PGM_START_DATE: '2026-12-10',
    PGM_END_DATE: '2026-12-24',
    EN_DAY: 'Thu',
    PGM_START_TIME: '19:00',
    PGM_END_TIME: '20:30',
  });
  assert.equal(withoutNotes.descriptionSource, 'constructed');
  assert.match(withoutNotes.description, /Activity type: Yoga/);
  assert.match(withoutNotes.description, /Target group: General Public/);
  assert.match(withoutNotes.description, /Ages 18\+/);
  assert.match(withoutNotes.description, /Fee: Free/);
  assert.match(withoutNotes.description, /2026-12-10 to 2026-12-24/);
});

test('preprocessDatasets separates exact vs normalized matches, skips duplicates, and assigns LCSD presenter', () => {
  const sampleGeoJson = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 1,
        geometry: { type: 'Point', coordinates: [114.149626, 22.286003] },
        properties: {
          OBJECTID: 1,
          NameEN: 'Sheung Wan Sports Centre',
          DistrictEN: 'CENTRAL AND WESTERN',
          AddressEN: '11/F-13/F, Sheung Wan Municipal Services Building',
        },
      },
      {
        type: 'Feature',
        id: 2,
        geometry: { type: 'Point', coordinates: [114.211788, 22.283689] },
        properties: {
          OBJECTID: 2,
          NameEN: 'Quarry Bay Sports Centre',
          DistrictEN: 'EASTERN',
          AddressEN: '6/F-7/F, Quarry Bay Municipal Services Building',
        },
      },
    ],
  };

  const sampleActivities = [
    {
      ACTIVITY_NO: 'A1',
      EN_PGM_NAME: 'Badminton Fun Day',
      EN_VENUE: 'Sheung Wan Sports Centre',
      EN_ACT_TYPE_NAME: 'Badminton',
      FEE: 20,
      MIN_AGE: 12,
      MAX_AGE: 199,
      EN_NOTES: null,
    },
    {
      ACTIVITY_NO: 'A1', // duplicate activity no
      EN_PGM_NAME: 'Badminton Fun Day',
      EN_VENUE: 'Sheung Wan Sports Centre',
      EN_ACT_TYPE_NAME: 'Badminton',
    },
    {
      ACTIVITY_NO: 'A2',
      EN_PGM_NAME: 'Yoga Morning',
      EN_VENUE: 'sheung wan sports centre', // normalized match
      EN_ACT_TYPE_NAME: 'Yoga',
      FEE: 0,
      EN_NOTES: '',
    },
    {
      ACTIVITY_NO: 'A3',
      EN_PGM_NAME: 'Table Tennis Clinic',
      EN_VENUE: 'Sheung Wan Sports Centre',
      EN_ACT_TYPE_NAME: 'Table-tennis',
      FEE: 30,
    },
    {
      ACTIVITY_NO: 'A4',
      EN_PGM_NAME: 'Park Walk',
      EN_VENUE: 'Victoria Park', // unmatched non-sports-centre
      EN_ACT_TYPE_NAME: 'Walking',
    },
  ];

  const result = preprocessDatasets(sampleActivities, sampleGeoJson, {
    targetVenueCount: 1,
    minActivitiesPerVenue: 3,
  });

  assert.equal(result.locations.length, 1);
  assert.equal(result.events.length, 3);
  assert.equal(result.report.totals.exactMatchedActivities, 2);
  assert.equal(result.report.totals.normalizedMatchedActivities, 1);
  assert.equal(result.report.totals.duplicateActivities, 1);
  assert.equal(result.report.totals.unmatchedActivityUniqueVenues, 1);
  assert.equal(result.events[0].presenter, DEFAULT_PRESENTER);
});
