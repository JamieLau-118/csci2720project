/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members: 
 *
 * Prints a concise console summary of the generated dataset matching report.
 */
const fs = require('fs');
const path = require('path');

const REPORT_PATH = path.resolve(
  __dirname,
  '..',
  'data',
  'reports',
  'matching-report.json'
);

function printReport() {
  if (!fs.existsSync(REPORT_PATH)) {
    console.error(
      `Matching report not found at ${REPORT_PATH}. Run "npm run data:preprocess" first.`
    );
    process.exit(1);
  }

  const report = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'));
  console.log('=== HK LCSD Dataset Matching Report ===');
  console.log(`Generated At: ${report.generatedAt}`);
  console.log(`Raw Activities: ${report.totals.rawActivities}`);
  console.log(`Raw Sports Centres: ${report.totals.rawSportsCentres}`);
  console.log(`Exact Matched Activities: ${report.totals.exactMatchedActivities}`);
  console.log(`Normalized Matched Activities: ${report.totals.normalizedMatchedActivities}`);
  console.log(`Unmatched Activity Venue Names: ${report.totals.unmatchedActivityUniqueVenues}`);
  console.log(`Unmatched Sports Centres: ${report.totals.unmatchedSportsCentres}`);
  console.log(`Duplicate Activities Skipped: ${report.totals.duplicateActivities}`);
  console.log(
    `Selected Venues: ${report.totals.selectedVenuesCount} across ${report.totals.selectedDistrictCount} districts`
  );
  console.log(`Selected Events: ${report.totals.selectedEventsCount}`);
  console.log('\nSelected Venues:');
  report.selectedVenues.forEach((v, idx) => {
    console.log(
      `  ${String(idx + 1).padStart(2, ' ')}. ${v.name} (${v.district}) — ${v.activityCount} events [${v.latitude}, ${v.longitude}]`
    );
  });
}

if (require.main === module) {
  printReport();
}

module.exports = { printReport };
