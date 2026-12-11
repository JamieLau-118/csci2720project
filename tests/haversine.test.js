/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Unit Tests: Haversine Distance Calculation (kilometres)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateHaversineKm } = require('../server/utils/haversine');

test('returns 0 km for identical coordinates', () => {
  const dist = calculateHaversineKm(22.286003, 114.149626, 22.286003, 114.149626);
  assert.equal(dist, 0);
});

test('calculates realistic Hong Kong distance (CUHK to Sheung Wan Sports Centre)', () => {
  // CUHK Shatin (~22.4196, 114.2068) to Sheung Wan Sports Centre (22.286003, 114.149626)
  const dist = calculateHaversineKm(22.4196, 114.2068, 22.286003, 114.149626);
  assert.ok(dist > 15 && dist < 17, `Expected ~16 km, got ${dist} km`);
});

test('distance calculation is symmetric', () => {
  const d1 = calculateHaversineKm(22.244481, 114.155416, 22.484754, 114.143135);
  const d2 = calculateHaversineKm(22.484754, 114.143135, 22.244481, 114.155416);
  assert.equal(d1, d2);
  assert.ok(d1 > 26 && d1 < 28, `Expected ~26.7 km, got ${d1} km`);
});

test('throws TypeError for non-finite coordinates', () => {
  assert.throws(
    () => calculateHaversineKm(NaN, 114.15, 22.28, 114.15),
    TypeError
  );
});
