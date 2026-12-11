/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Unit Tests: Deterministic Event Recommendation Scoring
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  scoreAndRecommendEvents,
} = require('../server/services/recommendationService');

const MOCK_EVENTS = [
  {
    _id: 'e1',
    title: 'Free Weekend Badminton',
    activityType: 'Badminton',
    district: 'Eastern',
    minAge: 15,
    maxAge: 60,
    fee: 0,
    dayOfWeek: 'Sat',
    placesLeft: 10,
    startDateTime: '2026-12-12T09:00:00Z',
  },
  {
    _id: 'e2',
    title: 'Elderly Tai Chi Weekday',
    activityType: 'Tai Chi',
    district: 'Southern',
    minAge: 60,
    maxAge: 199,
    fee: 0,
    dayOfWeek: 'Tue',
    placesLeft: 5,
    startDateTime: '2026-12-15T08:00:00Z',
  },
  {
    _id: 'e3',
    title: 'Paid Badminton Evening',
    activityType: 'Badminton',
    district: 'Wan Chai',
    minAge: 18,
    maxAge: 199,
    fee: 120,
    dayOfWeek: 'Wed',
    placesLeft: 8,
    startDateTime: '2026-12-16T19:00:00Z',
  },
];

test('ranks events deterministically and excludes age-ineligible programmes', () => {
  const res = scoreAndRecommendEvents(MOCK_EVENTS, {
    activityTypes: ['Badminton'],
    districts: ['Eastern'],
    age: 22,
    feePreference: 'free',
    preferredDays: 'weekend',
  });

  // e2 (minAge 60) must be excluded for a 22-year-old
  assert.equal(res.recommendations.length, 2);
  assert.equal(res.recommendations[0].event._id, 'e1');
  assert.equal(res.recommendations[0].matchPercentage, 100);
  assert.ok(
    res.recommendations[0].reasons.some((r) => r.includes('Badminton'))
  );
  assert.ok(
    res.recommendations[0].reasons.some((r) => r.includes('Eastern'))
  );
  assert.ok(res.recommendations[0].reasons.some((r) => r.includes('Free')));
});

test('handles empty / incomplete preferences gracefully', () => {
  const res = scoreAndRecommendEvents(MOCK_EVENTS, {});
  assert.equal(res.criteriaUsed, 0);
  assert.equal(res.recommendations.length, 3);
  assert.ok(res.recommendations[0].reasons.length > 0);
});
