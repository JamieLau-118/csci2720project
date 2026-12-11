/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members: 
 *
 * Official Dataset Preprocessor & Venue Matcher
 * - Matches LCSD activities (EN_VENUE) to CSDI Sports Centres (NameEN)
 * - Keeps exact matches strictly separated from deterministic normalized matches
 * - Selects 10 matched official venues across diverse Hong Kong districts,
 *   each hosting at least 3 valid activities
 * - Constructs factual descriptions when EN_NOTES is empty (never invents data)
 * - Defaults presenter/provider to "Leisure and Cultural Services Department"
 * - Outputs processed JSON files and detailed matching reports
 */
const fs = require('fs');
const path = require('path');

const RAW_DIR = path.resolve(__dirname, '..', 'data', 'raw');
const PROCESSED_DIR = path.resolve(__dirname, '..', 'data', 'processed');
const REPORTS_DIR = path.resolve(__dirname, '..', 'data', 'reports');

const DEFAULT_PRESENTER = 'Leisure and Cultural Services Department';
const TARGET_VENUE_COUNT = 10;
const MIN_ACTIVITIES_PER_VENUE = 3;

// Hong Kong geographic bounding box for coordinate sanity validation
const HK_LAT_MIN = 22.1;
const HK_LAT_MAX = 22.6;
const HK_LNG_MIN = 113.8;
const HK_LNG_MAX = 114.5;

/**
 * Deterministic venue-name normalizer.
 * Used ONLY when an exact match between EN_VENUE and NameEN fails.
 */
function normalizeVenueName(name) {
  if (typeof name !== 'string') return '';
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[-–—/]/g, ' ')
    .replace(/[.,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formats uppercase CSDI district names (e.g. "WONG TAI SIN") into readable
 * Title Case ("Wong Tai Sin") while preserving "and" in lowercase.
 */
function formatDistrictName(rawDistrict) {
  if (typeof rawDistrict !== 'string' || !rawDistrict.trim()) {
    return 'Unknown District';
  }
  return rawDistrict
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word, index) => {
      if (index > 0 && (word === 'and' || word === 'of')) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function cleanOptionalText(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || /^n\.?a\.?$/i.test(trimmed)) return null;
  return trimmed;
}

/**
 * Validates WGS84 latitude and longitude for Hong Kong.
 */
function validateCoordinates(latitude, longitude) {
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return { valid: false, reason: 'Non-numeric or missing coordinates' };
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return { valid: false, reason: 'Coordinates outside valid WGS84 range' };
  }
  if (
    latitude < HK_LAT_MIN ||
    latitude > HK_LAT_MAX ||
    longitude < HK_LNG_MIN ||
    longitude > HK_LNG_MAX
  ) {
    return { valid: false, reason: 'Coordinates outside Hong Kong bounding box' };
  }
  return { valid: true };
}

/**
 * Formats a clean schedule summary from supported official fields only.
 */
function formatSchedule(record) {
  const parts = [];
  const startDate = cleanOptionalText(record.PGM_START_DATE);
  const endDate = cleanOptionalText(record.PGM_END_DATE);
  const day = cleanOptionalText(record.EN_DAY);
  const startTime = cleanOptionalText(record.PGM_START_TIME);
  const endTime = cleanOptionalText(record.PGM_END_TIME);

  if (startDate && endDate && startDate !== endDate) {
    parts.push(`${startDate} to ${endDate}`);
  } else if (startDate) {
    parts.push(startDate);
  }
  if (day) {
    parts.push(`(${day})`);
  }
  if (startTime && endTime) {
    parts.push(`${startTime}-${endTime}`);
  } else if (startTime) {
    parts.push(startTime);
  }
  return parts.join(' ').trim();
}

/**
 * Formats age eligibility from official MIN_AGE and MAX_AGE fields.
 * LCSD SmartPLAY uses 199 (or >=150) to denote no upper age limit.
 */
function formatAgeRange(minAge, maxAge) {
  const hasMin = typeof minAge === 'number' && Number.isFinite(minAge) && minAge >= 0;
  const hasMax = typeof maxAge === 'number' && Number.isFinite(maxAge) && maxAge >= 0;
  if (hasMin && hasMax) {
    if (maxAge >= 150) {
      return minAge === 0 ? 'All ages' : `Ages ${minAge}+`;
    }
    if (minAge === maxAge) {
      return `Age ${minAge}`;
    }
    return `Ages ${minAge}-${maxAge}`;
  }
  if (hasMin) return `Ages ${minAge}+`;
  if (hasMax && maxAge < 150) return `Up to age ${maxAge}`;
  return null;
}

/**
 * Builds an activity description following project-specification-2026.pdf page 2:
 * - Use EN_NOTES when non-empty.
 * - Otherwise construct a short factual description from supported fields only
 *   (activity type, target group, age, fee, schedule). Never invent information.
 */
function buildDescription(record) {
  const rawNotes = cleanOptionalText(record.EN_NOTES);
  if (rawNotes) {
    return {
      description: rawNotes,
      descriptionSource: 'EN_NOTES',
    };
  }

  const segments = [];
  const actType = cleanOptionalText(record.EN_ACT_TYPE_NAME);
  const targetGroup = cleanOptionalText(record.EN_TARGET_GRP);
  const ageText = formatAgeRange(record.MIN_AGE, record.MAX_AGE);
  const feeValue =
    typeof record.FEE === 'number' && Number.isFinite(record.FEE) ? record.FEE : null;
  const schedule = formatSchedule(record);

  if (actType) segments.push(`Activity type: ${actType}`);
  if (targetGroup) segments.push(`Target group: ${targetGroup}`);
  if (ageText) segments.push(`Eligibility: ${ageText}`);
  if (feeValue !== null) {
    segments.push(
      feeValue === 0 ? 'Fee: Free' : `Fee: HK$${Number(feeValue.toFixed(2))}`
    );
  }
  if (schedule) segments.push(`Schedule: ${schedule}`);

  const constructed =
    segments.length > 0
      ? `${segments.join('. ')}.`
      : 'Community recreation and sports programme organised by the Leisure and Cultural Services Department.';

  return {
    description: constructed,
    descriptionSource: 'constructed',
  };
}

/**
 * Pure preprocessing function operating on in-memory raw JSON & GeoJSON objects.
 */
function preprocessDatasets(rawActivities, rawSportsCentres, options = {}) {
  const targetVenueCount = options.targetVenueCount || TARGET_VENUE_COUNT;
  const minActivitiesPerVenue =
    options.minActivitiesPerVenue || MIN_ACTIVITIES_PER_VENUE;

  if (!Array.isArray(rawActivities)) {
    throw new Error('Raw activities data must be an array.');
  }
  if (
    !rawSportsCentres ||
    rawSportsCentres.type !== 'FeatureCollection' ||
    !Array.isArray(rawSportsCentres.features)
  ) {
    throw new Error('Raw sports centres data must be a GeoJSON FeatureCollection.');
  }

  const exactCentreMap = new Map();
  const normalizedCentreMap = new Map();
  const duplicateCentres = [];
  const discardedCentres = [];
  const validCentres = [];

  for (const feature of rawSportsCentres.features) {
    const props = feature && feature.properties ? feature.properties : {};
    const nameEN = cleanOptionalText(props.NameEN);
    if (!nameEN) {
      discardedCentres.push({
        objectId: props.OBJECTID ?? feature.id ?? null,
        reason: 'Missing NameEN field',
      });
      continue;
    }

    const geomCoords =
      feature.geometry &&
      feature.geometry.type === 'Point' &&
      Array.isArray(feature.geometry.coordinates)
        ? feature.geometry.coordinates
        : null;

    const longitude =
      geomCoords && typeof geomCoords[0] === 'number'
        ? geomCoords[0]
        : typeof props.LONGITUDE === 'number'
          ? props.LONGITUDE
          : NaN;
    const latitude =
      geomCoords && typeof geomCoords[1] === 'number'
        ? geomCoords[1]
        : typeof props.LATITUDE === 'number'
          ? props.LATITUDE
          : NaN;

    const coordCheck = validateCoordinates(latitude, longitude);
    if (!coordCheck.valid) {
      discardedCentres.push({
        objectId: props.OBJECTID ?? feature.id ?? null,
        nameEN,
        latitude,
        longitude,
        reason: coordCheck.reason,
      });
      continue;
    }

    const normalizedName = normalizeVenueName(nameEN);
    if (exactCentreMap.has(nameEN)) {
      duplicateCentres.push({
        nameEN,
        objectId: props.OBJECTID ?? feature.id ?? null,
        reason: 'Duplicate exact NameEN in Sports Centres GeoJSON',
      });
      continue;
    }

    const centreRecord = {
      sourceObjectId: props.OBJECTID ?? feature.id ?? null,
      name: nameEN,
      normalizedName,
      district: formatDistrictName(props.DistrictEN),
      sourceDistrict: cleanOptionalText(props.DistrictEN),
      address: cleanOptionalText(props.AddressEN),
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      facilityTypes: cleanOptionalText(props.FacilityTypeEN)
        ? props.FacilityTypeEN.split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      openingHours: cleanOptionalText(props.OpeningHoursEN),
      telephone: cleanOptionalText(props.TelephoneEN),
      website: cleanOptionalText(props.WebsiteEN),
      sourceLastUpdate:
        typeof props.LASTUPDATE === 'number' && Number.isFinite(props.LASTUPDATE)
          ? new Date(props.LASTUPDATE).toISOString()
          : null,
    };

    validCentres.push(centreRecord);
    exactCentreMap.set(nameEN, centreRecord);
    if (!normalizedCentreMap.has(normalizedName)) {
      normalizedCentreMap.set(normalizedName, centreRecord);
    }
  }

  // Process activities and match EN_VENUE -> NameEN
  const seenActivityNos = new Set();
  const duplicateActivities = [];
  const discardedActivities = [];
  const matchedByCentre = new Map();
  const exactMatchedVenues = new Map();
  const normalizedMatchedVenues = new Map();
  const unmatchedActivityVenues = new Map();

  let exactMatchedActivityCount = 0;
  let normalizedMatchedActivityCount = 0;

  for (const raw of rawActivities) {
    if (!raw || typeof raw !== 'object') {
      discardedActivities.push({ reason: 'Malformed non-object activity record' });
      continue;
    }

    const activityNo = cleanOptionalText(raw.ACTIVITY_NO);
    const title = cleanOptionalText(raw.EN_PGM_NAME);
    const rawVenue = cleanOptionalText(raw.EN_VENUE);

    if (!title) {
      discardedActivities.push({
        activityNo,
        venue: rawVenue,
        reason: 'Missing EN_PGM_NAME (activity title)',
      });
      continue;
    }
    if (!rawVenue) {
      discardedActivities.push({
        activityNo,
        title,
        reason: 'Missing EN_VENUE (venue name)',
      });
      continue;
    }

    if (activityNo) {
      if (seenActivityNos.has(activityNo)) {
        duplicateActivities.push({
          activityNo,
          title,
          venue: rawVenue,
          reason: 'Duplicate ACTIVITY_NO in activity feed',
        });
        continue;
      }
      seenActivityNos.add(activityNo);
    }

    // Pass 1: Exact match (EN_VENUE === NameEN)
    let matchedCentre = exactCentreMap.get(rawVenue) || null;
    let matchType = matchedCentre ? 'exact' : null;

    // Pass 2: Deterministic normalized match (only if exact match failed)
    if (!matchedCentre) {
      const normalizedVenue = normalizeVenueName(rawVenue);
      if (normalizedCentreMap.has(normalizedVenue)) {
        matchedCentre = normalizedCentreMap.get(normalizedVenue);
        matchType = 'normalized';
      }
    }

    if (!matchedCentre) {
      unmatchedActivityVenues.set(
        rawVenue,
        (unmatchedActivityVenues.get(rawVenue) || 0) + 1
      );
      discardedActivities.push({
        activityNo,
        title,
        venue: rawVenue,
        reason: 'Venue not matched to official Sports Centres GeoJSON (NameEN)',
      });
      continue;
    }

    if (matchType === 'exact') {
      exactMatchedActivityCount += 1;
      exactMatchedVenues.set(
        matchedCentre.name,
        (exactMatchedVenues.get(matchedCentre.name) || 0) + 1
      );
    } else {
      normalizedMatchedActivityCount += 1;
      const key = `${rawVenue} => ${matchedCentre.name}`;
      normalizedMatchedVenues.set(key, (normalizedMatchedVenues.get(key) || 0) + 1);
    }

    const { description, descriptionSource } = buildDescription(raw);
    const schedule = formatSchedule(raw);
    const startDate = cleanOptionalText(raw.PGM_START_DATE);
    const endDate = cleanOptionalText(raw.PGM_END_DATE);
    const startTime = cleanOptionalText(raw.PGM_START_TIME);
    const endTime = cleanOptionalText(raw.PGM_END_TIME);

    // Combine start date + start time into a sortable ISO-compatible startDateTime
    let startDateTime = null;
    if (startDate) {
      const timePart = startTime && /^\d{2}:\d{2}$/.test(startTime) ? startTime : '00:00';
      const candidate = new Date(`${startDate}T${timePart}:00+08:00`);
      if (!Number.isNaN(candidate.getTime())) {
        startDateTime = candidate.toISOString();
      }
    }
    let endDateTime = null;
    if (endDate) {
      const timePart = endTime && /^\d{2}:\d{2}$/.test(endTime) ? endTime : '23:59';
      const candidate = new Date(`${endDate}T${timePart}:00+08:00`);
      if (!Number.isNaN(candidate.getTime())) {
        endDateTime = candidate.toISOString();
      }
    }

    const processedEvent = {
      sourceActivityNo: activityNo,
      title,
      venueName: matchedCentre.name,
      sourceVenueName: rawVenue,
      matchType,
      district: matchedCentre.district,
      activityType: cleanOptionalText(raw.EN_ACT_TYPE_NAME),
      targetGroup: cleanOptionalText(raw.EN_TARGET_GRP),
      minAge:
        typeof raw.MIN_AGE === 'number' && Number.isFinite(raw.MIN_AGE)
          ? raw.MIN_AGE
          : null,
      maxAge:
        typeof raw.MAX_AGE === 'number' && Number.isFinite(raw.MAX_AGE)
          ? raw.MAX_AGE
          : null,
      fee:
        typeof raw.FEE === 'number' && Number.isFinite(raw.FEE)
          ? Number(raw.FEE)
          : null,
      quota:
        typeof raw.QUOTA === 'number' && Number.isFinite(raw.QUOTA) ? raw.QUOTA : null,
      placesLeft:
        typeof raw.PLACES_LEFT === 'number' && Number.isFinite(raw.PLACES_LEFT)
          ? raw.PLACES_LEFT
          : null,
      enrolMethod: cleanOptionalText(raw.ENROL_METHOD),
      startDate,
      endDate,
      dayOfWeek: cleanOptionalText(raw.EN_DAY),
      startTime,
      endTime,
      startDateTime,
      endDateTime,
      scheduleDisplay: schedule || 'Schedule not specified',
      description,
      descriptionSource,
      presenter: DEFAULT_PRESENTER,
      sourceUrl: cleanOptionalText(raw.EN_URL),
    };

    if (!matchedByCentre.has(matchedCentre.name)) {
      matchedByCentre.set(matchedCentre.name, {
        centre: matchedCentre,
        events: [],
        exactCount: 0,
        normalizedCount: 0,
      });
    }
    const bucket = matchedByCentre.get(matchedCentre.name);
    bucket.events.push(processedEvent);
    if (matchType === 'exact') bucket.exactCount += 1;
    else bucket.normalizedCount += 1;
  }

  // Eligible centres: >= minActivitiesPerVenue matched activities
  const eligibleBuckets = Array.from(matchedByCentre.values()).filter(
    (b) => b.events.length >= minActivitiesPerVenue
  );

  // Sort deterministically: prefer exact-matched venues with higher activity counts, then alphabetical name
  eligibleBuckets.sort((a, b) => {
    const aHasExact = a.exactCount > 0 ? 1 : 0;
    const bHasExact = b.exactCount > 0 ? 1 : 0;
    if (bHasExact !== aHasExact) return bHasExact - aHasExact;
    if (b.events.length !== a.events.length) return b.events.length - a.events.length;
    return a.centre.name.localeCompare(b.centre.name);
  });

  // Select up to targetVenueCount venues prioritizing geographic diversity across districts
  // Pass A: pick the top venue from distinct districts first (up to targetVenueCount)
  const selectedBuckets = [];
  const usedDistricts = new Set();
  const usedNames = new Set();

  for (const bucket of eligibleBuckets) {
    if (selectedBuckets.length >= targetVenueCount) break;
    if (!usedDistricts.has(bucket.centre.district)) {
      selectedBuckets.push(bucket);
      usedDistricts.add(bucket.centre.district);
      usedNames.add(bucket.centre.name);
    }
  }

  // Pass B: if fewer than targetVenueCount distinct districts exist, fill remaining deterministically
  for (const bucket of eligibleBuckets) {
    if (selectedBuckets.length >= targetVenueCount) break;
    if (!usedNames.has(bucket.centre.name)) {
      selectedBuckets.push(bucket);
      usedNames.add(bucket.centre.name);
    }
  }

  // Sort final selected venues alphabetically for stable output
  selectedBuckets.sort((a, b) => a.centre.name.localeCompare(b.centre.name));

  const selectedLocations = selectedBuckets.map((b) => ({
    ...b.centre,
    matchedEventCount: b.events.length,
    matchBreakdown: {
      exact: b.exactCount,
      normalized: b.normalizedCount,
    },
  }));

  const selectedEvents = selectedBuckets.flatMap((b) =>
    b.events.sort((e1, e2) => {
      const d1 = e1.startDateTime || '';
      const d2 = e2.startDateTime || '';
      if (d1 !== d2) return d1.localeCompare(d2);
      return e1.title.localeCompare(e2.title);
    })
  );

  const unmatchedSportsCentres = validCentres
    .filter((c) => !matchedByCentre.has(c.name))
    .map((c) => ({ nameEN: c.name, district: c.district }))
    .sort((a, b) => a.nameEN.localeCompare(b.nameEN));

  const eligibleButNotSelected = eligibleBuckets
    .filter((b) => !usedNames.has(b.centre.name))
    .map((b) => ({
      nameEN: b.centre.name,
      district: b.centre.district,
      activityCount: b.events.length,
      reason: `Not among the ${targetVenueCount} venues selected for multi-district coverage`,
    }));

  const belowMinimumVenues = Array.from(matchedByCentre.values())
    .filter((b) => b.events.length < minActivitiesPerVenue)
    .map((b) => ({
      nameEN: b.centre.name,
      district: b.centre.district,
      activityCount: b.events.length,
      reason: `Fewer than ${minActivitiesPerVenue} matched activities`,
    }));

  const report = {
    generatedAt: new Date().toISOString(),
    parameters: {
      targetVenueCount,
      minActivitiesPerVenue,
      defaultPresenter: DEFAULT_PRESENTER,
    },
    totals: {
      rawActivities: rawActivities.length,
      rawSportsCentres: rawSportsCentres.features.length,
      validSportsCentres: validCentres.length,
      matchedActivitiesTotal: exactMatchedActivityCount + normalizedMatchedActivityCount,
      exactMatchedActivities: exactMatchedActivityCount,
      normalizedMatchedActivities: normalizedMatchedActivityCount,
      exactMatchedUniqueVenues: exactMatchedVenues.size,
      normalizedMatchedUniqueMappings: normalizedMatchedVenues.size,
      unmatchedActivityUniqueVenues: unmatchedActivityVenues.size,
      unmatchedSportsCentres: unmatchedSportsCentres.length,
      duplicateActivities: duplicateActivities.length,
      duplicateSportsCentres: duplicateCentres.length,
      discardedActivities: discardedActivities.length,
      discardedSportsCentres: discardedCentres.length,
      eligibleVenuesMeetingMinimum: eligibleBuckets.length,
      selectedVenuesCount: selectedLocations.length,
      selectedEventsCount: selectedEvents.length,
      selectedDistrictCount: new Set(selectedLocations.map((l) => l.district)).size,
    },
    selectedVenues: selectedLocations.map((l) => ({
      name: l.name,
      district: l.district,
      latitude: l.latitude,
      longitude: l.longitude,
      activityCount: l.matchedEventCount,
      matchBreakdown: l.matchBreakdown,
    })),
    exactMatches: Array.from(exactMatchedVenues.entries())
      .map(([venue, activityCount]) => ({ venue, activityCount }))
      .sort((a, b) => b.activityCount - a.activityCount || a.venue.localeCompare(b.venue)),
    normalizedMatches: Array.from(normalizedMatchedVenues.entries())
      .map(([mapping, activityCount]) => ({ mapping, activityCount }))
      .sort((a, b) => b.activityCount - a.activityCount),
    belowMinimumVenues,
    eligibleButNotSelectedCount: eligibleButNotSelected.length,
    unmatchedSportsCentres,
    unmatchedActivityVenuesTop50: Array.from(unmatchedActivityVenues.entries())
      .map(([venue, activityCount]) => ({ venue, activityCount }))
      .sort((a, b) => b.activityCount - a.activityCount || a.venue.localeCompare(b.venue))
      .slice(0, 50),
    duplicates: {
      activities: duplicateActivities.slice(0, 100),
      sportsCentres: duplicateCentres,
    },
    discardedSummary: {
      sportsCentres: discardedCentres,
      activitiesByReason: Object.entries(
        discardedActivities.reduce((acc, item) => {
          acc[item.reason] = (acc[item.reason] || 0) + 1;
          return acc;
        }, {})
      ).map(([reason, count]) => ({ reason, count })),
    },
  };

  return {
    locations: selectedLocations,
    events: selectedEvents,
    report,
  };
}

function buildMarkdownReport(report, downloadMeta) {
  const lines = [
    '# Dataset Preprocessing & Venue Matching Report',
    '',
    `- **Generated at:** ${report.generatedAt}`,
    `- **Download retrieved at:** ${downloadMeta?.retrievedAt || 'Manual raw files (no download-metadata.json)'}`,
    `- **Selection policy:** ${report.parameters.targetVenueCount} official Sports Centres across distinct Hong Kong districts, each with at least ${report.parameters.minActivitiesPerVenue} matched activities.`,
    '',
    '## Summary Totals',
    '',
    '| Metric | Count |',
    '|---|---:|',
    `| Raw activity records | ${report.totals.rawActivities} |`,
    `| Raw Sports Centres features | ${report.totals.rawSportsCentres} |`,
    `| Valid Sports Centres | ${report.totals.validSportsCentres} |`,
    `| Exact matched activities (\`EN_VENUE === NameEN\`) | ${report.totals.exactMatchedActivities} |`,
    `| Normalized matched activities | ${report.totals.normalizedMatchedActivities} |`,
    `| Exact matched unique venues | ${report.totals.exactMatchedUniqueVenues} |`,
    `| Normalized matched unique mappings | ${report.totals.normalizedMatchedUniqueMappings} |`,
    `| Duplicate activity records skipped | ${report.totals.duplicateActivities} |`,
    `| Duplicate Sports Centres skipped | ${report.totals.duplicateSportsCentres} |`,
    `| Discarded activity records | ${report.totals.discardedActivities} |`,
    `| Discarded Sports Centres | ${report.totals.discardedSportsCentres} |`,
    `| Unmatched unique activity venue names | ${report.totals.unmatchedActivityUniqueVenues} |`,
    `| Unmatched official Sports Centres | ${report.totals.unmatchedSportsCentres} |`,
    `| Eligible matched venues (>= ${report.parameters.minActivitiesPerVenue} activities) | ${report.totals.eligibleVenuesMeetingMinimum} |`,
    `| **Selected venues** | **${report.totals.selectedVenuesCount}** |`,
    `| **Selected events** | **${report.totals.selectedEventsCount}** |`,
    `| **Districts covered by selected venues** | **${report.totals.selectedDistrictCount}** |`,
    '',
    '## Selected 10 Venues',
    '',
    '| # | Sports Centre (`NameEN`) | District | Latitude | Longitude | Activities | Exact | Normalized |',
    '|---:|---|---|---:|---:|---:|---:|---:|',
    ...report.selectedVenues.map(
      (v, idx) =>
        `| ${idx + 1} | ${v.name} | ${v.district} | ${v.latitude} | ${v.longitude} | ${v.activityCount} | ${v.matchBreakdown.exact} | ${v.matchBreakdown.normalized} |`
    ),
    '',
    '## Normalized Matches (Non-Exact)',
    '',
  ];

  if (report.normalizedMatches.length === 0) {
    lines.push('None — all matched venues succeeded via exact `EN_VENUE === NameEN` matching.');
  } else {
    lines.push('| Activity `EN_VENUE` => GeoJSON `NameEN` | Activities |');
    lines.push('|---|---:|');
    for (const m of report.normalizedMatches) {
      lines.push(`| ${m.mapping} | ${m.activityCount} |`);
    }
  }

  lines.push('', '## Discarded Activity Records by Reason', '');
  lines.push('| Reason | Count |', '|---|---:|');
  for (const item of report.discardedSummary.activitiesByReason) {
    lines.push(`| ${item.reason} | ${item.count} |`);
  }

  lines.push(
    '',
    '## Notes on Unmatched Activity Venues',
    '',
    'The LCSD Community Recreation and Sports Programmes dataset covers all LCSD facilities (parks, playgrounds, swimming pools, tennis courts, beaches, community halls, and sports centres), whereas the CSDI Sports Centres GeoJSON contains indoor Sports Centres only. Therefore non-sports-centre venues are intentionally excluded during matching rather than fabricated or assigned guessed coordinates.',
    ''
  );

  return lines.join('\n');
}

function runPreprocessFromDisk() {
  const activitiesPath = path.join(RAW_DIR, 'smartplay-activities.json');
  const centresPath = path.join(RAW_DIR, 'sports-centres.geojson');
  const metaPath = path.join(RAW_DIR, 'download-metadata.json');

  if (!fs.existsSync(activitiesPath)) {
    throw new Error(
      `Missing raw activities file: ${activitiesPath}. Run "npm run data:download" first (or place the official JSON manually).`
    );
  }
  if (!fs.existsSync(centresPath)) {
    throw new Error(
      `Missing raw sports centres GeoJSON file: ${centresPath}. Run "npm run data:download" first (or place the official GeoJSON manually).`
    );
  }

  let rawActivities;
  let rawCentres;
  try {
    rawActivities = JSON.parse(fs.readFileSync(activitiesPath, 'utf8'));
  } catch (err) {
    throw new Error(`Malformed JSON in ${activitiesPath}: ${err.message}`);
  }
  try {
    rawCentres = JSON.parse(fs.readFileSync(centresPath, 'utf8'));
  } catch (err) {
    throw new Error(`Malformed GeoJSON in ${centresPath}: ${err.message}`);
  }

  const downloadMeta = fs.existsSync(metaPath)
    ? JSON.parse(fs.readFileSync(metaPath, 'utf8'))
    : null;

  const { locations, events, report } = preprocessDatasets(rawActivities, rawCentres);

  if (locations.length < TARGET_VENUE_COUNT) {
    throw new Error(
      `Only ${locations.length} matched venues met the minimum requirement of ${MIN_ACTIVITIES_PER_VENUE} activities (expected ${TARGET_VENUE_COUNT}).`
    );
  }

  fs.mkdirSync(PROCESSED_DIR, { recursive: true });
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const summary = {
    preprocessedAt: report.generatedAt,
    retrievedAt: downloadMeta?.retrievedAt || null,
    sources: downloadMeta?.sources || {
      activities: {
        datasetPage: 'https://data.gov.hk/en-data/dataset/hk-lcsd-prog-smartplay-prog',
      },
      sportsCentres: {
        datasetPage: 'https://data.gov.hk/en-data/dataset/hk-lcsd-csdi-sports-centres',
      },
    },
    locationCount: locations.length,
    eventCount: events.length,
    districts: Array.from(new Set(locations.map((l) => l.district))).sort(),
    activityTypes: Array.from(
      new Set(events.map((e) => e.activityType).filter(Boolean))
    ).sort(),
    descriptionSources: events.reduce((acc, e) => {
      acc[e.descriptionSource] = (acc[e.descriptionSource] || 0) + 1;
      return acc;
    }, {}),
  };

  fs.writeFileSync(
    path.join(PROCESSED_DIR, 'locations.json'),
    JSON.stringify(locations, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(PROCESSED_DIR, 'events.json'),
    JSON.stringify(events, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(PROCESSED_DIR, 'dataset-summary.json'),
    JSON.stringify(summary, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, 'matching-report.json'),
    JSON.stringify(report, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, 'matching-report.md'),
    buildMarkdownReport(report, downloadMeta),
    'utf8'
  );

  console.log('[data:preprocess] Preprocessing complete:');
  console.log(`  - Selected venues: ${locations.length} across ${summary.districts.length} districts`);
  console.log(`  - Selected events: ${events.length}`);
  console.log(
    `  - Exact matched activities (all venues): ${report.totals.exactMatchedActivities}`
  );
  console.log(
    `  - Normalized matched activities (all venues): ${report.totals.normalizedMatchedActivities}`
  );
  console.log(`  - Reports saved to: ${REPORTS_DIR}`);

  return { locations, events, report, summary };
}

if (require.main === module) {
  try {
    runPreprocessFromDisk();
  } catch (err) {
    console.error(`[data:preprocess] Error: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  normalizeVenueName,
  formatDistrictName,
  validateCoordinates,
  formatSchedule,
  formatAgeRange,
  buildDescription,
  preprocessDatasets,
  runPreprocessFromDisk,
  DEFAULT_PRESENTER,
  TARGET_VENUE_COUNT,
  MIN_ACTIVITIES_PER_VENUE,
};
