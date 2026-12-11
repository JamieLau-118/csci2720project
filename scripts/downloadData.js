/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members: 
 *
 * Official Dataset Downloader
 * Downloads the two authoritative Hong Kong government datasets required by
 * project-specification-2026.pdf:
 *   1. LCSD Community Recreation and Sports Programmes (English JSON feed)
 *   2. LCSD / CSDI Sports Centres location data (GeoJSON, WGS84 / EPSG:4326)
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const RAW_DIR = path.resolve(__dirname, '..', 'data', 'raw');

const DEFAULT_ACTIVITIES_URL =
  'https://data.smartplay.lcsd.gov.hk/rest/cms/api/v1/publ/contents/open-data/activity-prog/file';
const DEFAULT_SPORTS_CENTRES_URL =
  'https://portal.csdi.gov.hk/server/rest/services/common/lcsd_rcd_1629267205215_31341/FeatureServer/0/query?where=1%3D1&outFields=*&f=geojson&outSR=4326';

const ACTIVITIES_URL = process.env.LCSD_ACTIVITIES_URL || DEFAULT_ACTIVITIES_URL;
const SPORTS_CENTRES_URL =
  process.env.CSDI_SPORTS_CENTRES_URL || DEFAULT_SPORTS_CENTRES_URL;

const ACTIVITIES_FILE = path.join(RAW_DIR, 'smartplay-activities.json');
const SPORTS_CENTRES_FILE = path.join(RAW_DIR, 'sports-centres.geojson');
const METADATA_FILE = path.join(RAW_DIR, 'download-metadata.json');

async function fetchJsonWithTimeout(url, label, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: 'application/json, application/geo+json;q=0.9, */*;q=0.8',
        'User-Agent': 'HK-Sports-Explorer-CourseProject/1.0',
      },
    });
    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} ${response.statusText} while fetching ${label} from ${url}`
      );
    }
    const text = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (parseErr) {
      throw new Error(
        `Invalid JSON returned for ${label} from ${url}: ${parseErr.message}`
      );
    }
    return {
      data: parsed,
      finalUrl: response.url,
      status: response.status,
      contentLength: Buffer.byteLength(text, 'utf8'),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function downloadAll() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  const retrievedAt = new Date().toISOString();

  console.log('[data:download] Downloading official Hong Kong government datasets...');
  console.log(`  1) Activities JSON:     ${ACTIVITIES_URL}`);
  console.log(`  2) Sports Centres GeoJSON: ${SPORTS_CENTRES_URL}`);

  try {
    const [activitiesRes, centresRes] = await Promise.all([
      fetchJsonWithTimeout(ACTIVITIES_URL, 'LCSD Community Recreation & Sports Programmes'),
      fetchJsonWithTimeout(SPORTS_CENTRES_URL, 'LCSD/CSDI Sports Centres GeoJSON'),
    ]);

    if (!Array.isArray(activitiesRes.data)) {
      throw new Error(
        'Expected LCSD activities response to be a JSON array of programme records.'
      );
    }
    if (
      !centresRes.data ||
      centresRes.data.type !== 'FeatureCollection' ||
      !Array.isArray(centresRes.data.features)
    ) {
      throw new Error(
        'Expected CSDI Sports Centres response to be a GeoJSON FeatureCollection.'
      );
    }

    fs.writeFileSync(
      ACTIVITIES_FILE,
      JSON.stringify(activitiesRes.data, null, 2),
      'utf8'
    );
    fs.writeFileSync(
      SPORTS_CENTRES_FILE,
      JSON.stringify(centresRes.data, null, 2),
      'utf8'
    );

    const metadata = {
      retrievedAt,
      attribution:
        'Data provided by the Leisure and Cultural Services Department (LCSD) and Common Spatial Data Infrastructure (CSDI) Portal via DATA.GOV.HK (The Government of the Hong Kong Special Administrative Region).',
      sources: {
        activities: {
          datasetPage: 'https://data.gov.hk/en-data/dataset/hk-lcsd-prog-smartplay-prog',
          requestedUrl: ACTIVITIES_URL,
          resolvedUrl: activitiesRes.finalUrl,
          httpStatus: activitiesRes.status,
          recordCount: activitiesRes.data.length,
          bytes: activitiesRes.contentLength,
          savedFile: 'data/raw/smartplay-activities.json',
        },
        sportsCentres: {
          datasetPage: 'https://data.gov.hk/en-data/dataset/hk-lcsd-csdi-sports-centres',
          csdiGeoportal:
            'https://portal.csdi.gov.hk/geoportal/?datasetId=lcsd_rcd_1629267205215_31341',
          requestedUrl: SPORTS_CENTRES_URL,
          resolvedUrl: centresRes.finalUrl,
          httpStatus: centresRes.status,
          featureCount: centresRes.data.features.length,
          exceededTransferLimit: Boolean(centresRes.data.exceededTransferLimit),
          bytes: centresRes.contentLength,
          savedFile: 'data/raw/sports-centres.geojson',
        },
      },
    };

    fs.writeFileSync(METADATA_FILE, JSON.stringify(metadata, null, 2), 'utf8');

    console.log('[data:download] Download succeeded:');
    console.log(
      `  - Saved ${activitiesRes.data.length} activity records to ${ACTIVITIES_FILE}`
    );
    console.log(
      `  - Saved ${centresRes.data.features.length} sports centre features to ${SPORTS_CENTRES_FILE}`
    );
    console.log(`  - Saved download metadata to ${METADATA_FILE}`);
    return metadata;
  } catch (err) {
    console.error(`[data:download] Automatic download failed: ${err.message}`);
    console.error('\nManual fallback instructions:');
    console.error(
      '  1. Download the official LCSD Community Recreation & Sports Programmes JSON from:'
    );
    console.error(`     ${ACTIVITIES_URL}`);
    console.error(`     Save it as: ${ACTIVITIES_FILE}`);
    console.error('  2. Download the official CSDI Sports Centres GeoJSON from:');
    console.error(`     ${SPORTS_CENTRES_URL}`);
    console.error(`     Save it as: ${SPORTS_CENTRES_FILE}`);
    console.error('  3. Then run: npm run data:preprocess');
    process.exitCode = 1;
    throw err;
  }
}

if (require.main === module) {
  downloadAll().catch(() => {
    process.exit(1);
  });
}

module.exports = {
  downloadAll,
  DEFAULT_ACTIVITIES_URL,
  DEFAULT_SPORTS_CENTRES_URL,
  RAW_DIR,
  ACTIVITIES_FILE,
  SPORTS_CENTRES_FILE,
  METADATA_FILE,
};
