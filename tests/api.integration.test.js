/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Full Backend API Integration Tests (runs against an isolated test MongoDB DB).
 * Covers:
 *   - Signup & Email Confirmation Code lifecycle (hashed storage, wrong code,
 *     max attempts, expired code, resend cooldown, valid one-time verification, restart)
 *   - Login, generic auth failures, logout, RBAC separation (401/403)
 *   - Locations list, sorting (name/distance/eventCount), filtering, single location + comments
 *   - Favourites add / deduplication / remove
 *   - Events list, likes toggle / uniqueness, random event picker, recommendations
 *   - Admin Event CRUD + DatasetMetadata lastUpdatedAt refresh
 *   - Admin User CRUD + self-delete guard + role escalation prevention
 *   - SPA nested-route fallback check
 */
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/hk_sports_events_test';
process.env.EMAIL_MODE = 'console';
process.env.EMAIL_VERIFICATION_EXPIRY_MINUTES = '10';
process.env.EMAIL_VERIFICATION_RESEND_COOLDOWN_SECONDS = '60';
process.env.EMAIL_VERIFICATION_MAX_ATTEMPTS = '3';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');

const { connectDB, disconnectDB } = require('../server/config/db');
const { createApp } = require('../server/app');
const User = require('../server/models/User');
const EmailVerification = require('../server/models/EmailVerification');
const Location = require('../server/models/Location');
const Event = require('../server/models/Event');
const Comment = require('../server/models/Comment');
const EventLike = require('../server/models/EventLike');
const DatasetMetadata = require('../server/models/DatasetMetadata');
const { hashVerificationCode } = require('../server/utils/tokens');

let app;
let locA;
let locB;
let event1;
let adminAgent;
let userAgent;

describe('HK Sports Explorer — Full API Integration Suite', () => {
  before(async () => {
    await connectDB(process.env.MONGODB_URI);
    await Promise.all([
      User.deleteMany({}),
      EmailVerification.deleteMany({}),
      Location.deleteMany({}),
      Event.deleteMany({}),
      Comment.deleteMany({}),
      EventLike.deleteMany({}),
      DatasetMetadata.deleteMany({}),
    ]);

    app = createApp();

    // Seed two real-coordinate HK locations and three events
    locA = await Location.create({
      name: 'Sheung Wan Sports Centre',
      normalizedName: 'sheung wan sports centre',
      district: 'Central and Western',
      address: '11/F-13/F, Sheung Wan Municipal Services Building',
      latitude: 22.286003,
      longitude: 114.149626,
      facilityTypes: ['BADMINTON COURTS', 'FITNESS ROOMS'],
    });

    locB = await Location.create({
      name: 'Wo Hing Sports Centre',
      normalizedName: 'wo hing sports centre',
      district: 'North',
      address: '8 Wo Ming Lane, Fanling',
      latitude: 22.484754,
      longitude: 114.143135,
      facilityTypes: ['BASKETBALL COURTS'],
    });

    event1 = await Event.create({
      sourceActivityNo: 'TEST-001',
      title: 'Badminton Morning Fun',
      location: locA._id,
      venueName: locA.name,
      district: locA.district,
      activityType: 'Badminton',
      minAge: 15,
      maxAge: 199,
      fee: 0,
      dayOfWeek: 'Sat',
      scheduleDisplay: '2026-12-12 (Sat) 09:00-11:00',
      description: 'Activity type: Badminton. Fee: Free.',
      descriptionSource: 'constructed',
      presenter: 'Leisure and Cultural Services Department',
    });

    await Event.create([
      {
        sourceActivityNo: 'TEST-002',
        title: 'Yoga Stretch',
        location: locA._id,
        venueName: locA.name,
        district: locA.district,
        activityType: 'Yoga',
        minAge: 18,
        maxAge: 65,
        fee: 45,
        dayOfWeek: 'Tue',
        scheduleDisplay: '2026-12-15 (Tue) 19:00-20:00',
        description: 'Activity type: Yoga. Fee: HK$45.',
        descriptionSource: 'constructed',
        presenter: 'Leisure and Cultural Services Department',
      },
      {
        sourceActivityNo: 'TEST-003',
        title: 'Basketball Skills',
        location: locB._id,
        venueName: locB.name,
        district: locB.district,
        activityType: 'Basketball',
        minAge: 12,
        maxAge: 30,
        fee: 80,
        dayOfWeek: 'Sun',
        scheduleDisplay: '2026-12-13 (Sun) 14:00-16:00',
        description: 'Activity type: Basketball. Fee: HK$80.',
        descriptionSource: 'constructed',
        presenter: 'Leisure and Cultural Services Department',
      },
    ]);

    await DatasetMetadata.create({
      key: 'primary',
      lastUpdatedAt: new Date('2026-12-01T00:00:00Z'),
      lastUpdatedReason: 'Test fixture import',
      locationCount: 2,
      eventCount: 3,
    });

    const adminHash = await bcrypt.hash('AdminSecret123!', 10);
    await User.create({
      username: 'testadmin',
      email: 'testadmin@example.com',
      passwordHash: adminHash,
      role: 'admin',
      emailVerified: true,
    });

    adminAgent = request.agent(app);
    userAgent = request.agent(app);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      EmailVerification.deleteMany({}),
      Location.deleteMany({}),
      Event.deleteMany({}),
      Comment.deleteMany({}),
      EventLike.deleteMany({}),
      DatasetMetadata.deleteMany({}),
    ]);
    await disconnectDB();
  });

  it('blocks unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/locations');
    assert.equal(res.status, 401);
  });

  it('signup creates unverified user, ignores client role spoof, hashes code, and enforces verification flows', async () => {
    // 1. Signup with spoofed role: admin -> must become role: user, emailVerified: false
    const signupRes = await request(app).post('/api/auth/signup').send({
      username: 'alice_hk',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      role: 'admin',
    });
    assert.equal(signupRes.status, 201);
    assert.equal(signupRes.body.verificationRequired, true);
    assert.equal(signupRes.body.code, undefined); // Never return OTP in API response

    const dbUser = await User.findOne({ username: 'alice_hk' });
    assert.equal(dbUser.role, 'user');
    assert.equal(dbUser.emailVerified, false);

    // 2. Unverified login blocked with 403
    const unverifiedLogin = await request(app).post('/api/auth/login').send({
      username: 'alice_hk',
      password: 'Password123!',
    });
    assert.equal(unverifiedLogin.status, 403);
    assert.equal(unverifiedLogin.body.code, 'EMAIL_NOT_VERIFIED');

    // 3. Resend cooldown enforced immediately after signup
    const cooldownRes = await request(app).post('/api/auth/resend-code').send({
      email: 'alice@example.com',
    });
    assert.equal(cooldownRes.status, 429);
    assert.equal(cooldownRes.body.code, 'RESEND_COOLDOWN');

    // 4. Replace stored code hash with known test code to verify wrong-code & max-attempts
    const evRec = await EmailVerification.findOne({ user: dbUser._id });
    assert.ok(evRec.codeHash && evRec.codeHash.length === 64); // SHA-256 hex, not plaintext
    evRec.codeHash = hashVerificationCode('654321', dbUser._id);
    await evRec.save();

    const wrong1 = await request(app)
      .post('/api/auth/verify-email')
      .send({ email: 'alice@example.com', code: '111111' });
    assert.equal(wrong1.status, 400);
    assert.equal(wrong1.body.attemptsRemaining, 2);

    const wrong2 = await request(app)
      .post('/api/auth/verify-email')
      .send({ email: 'alice@example.com', code: '222222' });
    assert.equal(wrong2.status, 400);
    assert.equal(wrong2.body.attemptsRemaining, 1);

    const wrong3 = await request(app)
      .post('/api/auth/verify-email')
      .send({ email: 'alice@example.com', code: '333333' });
    assert.equal(wrong3.status, 429);
    assert.equal(wrong3.body.code, 'MAX_ATTEMPTS_EXCEEDED');

    // 5. Simulate cooldown elapsed and resend a fresh code
    evRec.lastSentAt = new Date(Date.now() - 120 * 1000);
    await evRec.save();

    const resendOk = await request(app).post('/api/auth/resend-code').send({
      email: 'alice@example.com',
    });
    assert.equal(resendOk.status, 200);

    // 6. Test expired code rejection
    const latestRec = await EmailVerification.findOne({
      user: dbUser._id,
      invalidated: false,
      usedAt: null,
    });
    latestRec.expiresAt = new Date(Date.now() - 5000);
    latestRec.codeHash = hashVerificationCode('999888', dbUser._id);
    await latestRec.save();

    const expiredRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ email: 'alice@example.com', code: '999888' });
    assert.equal(expiredRes.status, 400);
    assert.equal(expiredRes.body.code, 'CODE_EXPIRED');

    // 7. Issue valid fresh code and complete verification (via userAgent to capture cookie)
    await EmailVerification.create({
      user: dbUser._id,
      email: dbUser.email,
      codeHash: hashVerificationCode('123456', dbUser._id),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      maxAttempts: 5,
      lastSentAt: new Date(),
    });

    const verifyOk = await userAgent
      .post('/api/auth/verify-email')
      .send({ email: 'alice@example.com', code: '123456' });
    assert.equal(verifyOk.status, 200);
    assert.equal(verifyOk.body.user.emailVerified, true);

    // Verify user can now access /api/auth/me
    const meRes = await userAgent.get('/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.username, 'alice_hk');
  });

  it('restart-signup removes an unverified account when wrong email was entered', async () => {
    const s = await request(app).post('/api/auth/signup').send({
      username: 'typo_user',
      email: 'wrong@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    assert.equal(s.status, 201);

    const restart = await request(app).post('/api/auth/restart-signup').send({
      email: 'wrong@example.com',
      password: 'Password123!',
    });
    assert.equal(restart.status, 200);

    const deleted = await User.findOne({ username: 'typo_user' });
    assert.equal(deleted, null);
  });

  it('uses generic login errors and supports locations sorting, filtering, Haversine distance, comments, favourites', async () => {
    const badLogin = await request(app).post('/api/auth/login').send({
      username: 'nonexistent_xyz',
      password: 'Password123!',
    });
    assert.equal(badLogin.status, 401);
    assert.equal(badLogin.body.error, 'Invalid username or password.');

    // Locations list sorted by eventCount desc -> locA (2) before locB (1)
    const locRes = await userAgent.get(
      '/api/locations?sortBy=eventCount&sortOrder=desc&lat=22.286&lng=114.15'
    );
    assert.equal(locRes.status, 200);
    assert.equal(locRes.body.locations.length, 2);
    assert.equal(locRes.body.locations[0].name, 'Sheung Wan Sports Centre');
    assert.equal(locRes.body.locations[0].eventCount, 2);
    assert.ok(locRes.body.locations[0].distanceKm < 1);

    // Distance filter within 5 km -> only Sheung Wan matches
    const nearRes = await userAgent.get(
      '/api/locations?lat=22.286&lng=114.15&maxDistance=5'
    );
    assert.equal(nearRes.status, 200);
    assert.equal(nearRes.body.locations.length, 1);

    // Post comment on locA & verify visible in location detail
    const commentRes = await userAgent
      .post(`/api/locations/${locA._id}/comments`)
      .send({ content: 'Great indoor badminton courts!' });
    assert.equal(commentRes.status, 201);

    const detailRes = await userAgent.get(`/api/locations/${locA._id}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.events.length, 2);
    assert.equal(detailRes.body.comments.length, 1);
    assert.equal(detailRes.body.comments[0].author.username, 'alice_hk');

    // Favourites: add twice (must deduplicate), list, remove
    await userAgent.post(`/api/favourites/${locA._id}`).expect(200);
    await userAgent.post(`/api/favourites/${locA._id}`).expect(200);
    const favsRes = await userAgent.get('/api/favourites');
    assert.equal(favsRes.status, 200);
    assert.equal(favsRes.body.favourites.length, 1);

    await userAgent.delete(`/api/favourites/${locA._id}`).expect(200);
    const favsAfter = await userAgent.get('/api/favourites');
    assert.equal(favsAfter.body.favourites.length, 0);
  });

  it('supports event likes, random event picker, and deterministic recommendations', async () => {
    const like1 = await userAgent.post(`/api/events/${event1._id}/like`);
    assert.equal(like1.status, 200);
    assert.equal(like1.body.liked, true);
    assert.equal(like1.body.likeCount, 1);

    const unlike = await userAgent.post(`/api/events/${event1._id}/like`);
    assert.equal(unlike.status, 200);
    assert.equal(unlike.body.liked, false);
    assert.equal(unlike.body.likeCount, 0);

    const randomRes = await userAgent.get('/api/events/random');
    assert.equal(randomRes.status, 200);
    assert.ok(randomRes.body.event._id);
    assert.ok(randomRes.body.event.location._id);

    const recRes = await userAgent.post('/api/events/recommendations').send({
      activityTypes: ['Badminton'],
      districts: ['Central and Western'],
      age: 25,
      feePreference: 'free',
      preferredDays: 'weekend',
    });
    assert.equal(recRes.status, 200);
    assert.equal(recRes.body.recommendations[0].event.title, 'Badminton Morning Fun');
    assert.equal(recRes.body.recommendations[0].matchPercentage, 100);
  });

  it('enforces RBAC: standard users receive 403 on admin endpoints', async () => {
    const evAdmin = await userAgent.get('/api/admin/events');
    assert.equal(evAdmin.status, 403);
    const userAdmin = await userAgent.get('/api/admin/users');
    assert.equal(userAdmin.status, 403);
  });

  it('allows admin full CRUD on events (updating lastUpdatedAt) and users (protecting self & roles)', async () => {
    const loginRes = await adminAgent.post('/api/auth/login').send({
      username: 'testadmin',
      password: 'AdminSecret123!',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.user.role, 'admin');

    // Create event
    const createEv = await adminAgent.post('/api/admin/events').send({
      title: 'Admin Created Pickleball',
      locationId: String(locA._id),
      description: 'Introductory pickleball session.',
      presenter: 'Leisure and Cultural Services Department',
      startDate: '2026-12-20',
      endDate: '2026-12-27',
      fee: 25,
    });
    assert.equal(createEv.status, 201);
    const createdId = createEv.body.event._id;
    assert.ok(
      new Date(createEv.body.meta.lastUpdatedAt).getTime() >
        new Date('2026-12-01T00:00:00Z').getTime()
    );

    // Reject invalid date order
    const badDate = await adminAgent.put(`/api/admin/events/${createdId}`).send({
      startDate: '2026-12-28',
      endDate: '2026-12-20',
    });
    assert.equal(badDate.status, 400);

    // Update event
    const updEv = await adminAgent.put(`/api/admin/events/${createdId}`).send({
      title: 'Admin Updated Pickleball',
    });
    assert.equal(updEv.status, 200);
    assert.equal(updEv.body.event.title, 'Admin Updated Pickleball');

    // Delete event
    const delEv = await adminAgent.delete(`/api/admin/events/${createdId}`);
    assert.equal(delEv.status, 200);

    // Admin User CRUD: create standard user with username & password only
    const createUser = await adminAgent.post('/api/admin/users').send({
      username: 'managed_user',
      password: 'InitialPassword1!',
    });
    assert.equal(createUser.status, 201);
    assert.equal(createUser.body.user.emailVerified, true);
    const managedId = createUser.body.user._id;

    // Prevent role escalation
    const escalate = await adminAgent.put(`/api/admin/users/${managedId}`).send({
      role: 'admin',
    });
    assert.equal(escalate.status, 403);

    // Update username & reset password
    const updUser = await adminAgent.put(`/api/admin/users/${managedId}`).send({
      username: 'managed_user_v2',
      password: 'NewPassword99!',
    });
    assert.equal(updUser.status, 200);

    // Verify new credentials work for login
    const testNewLogin = await request(app).post('/api/auth/login').send({
      username: 'managed_user_v2',
      password: 'NewPassword99!',
    });
    assert.equal(testNewLogin.status, 200);

    // Protect current logged-in admin from self-deletion
    const selfDel = await adminAgent.delete(
      `/api/admin/users/${loginRes.body.user.id}`
    );
    assert.equal(selfDel.status, 400);

    // Delete managed user
    const delUser = await adminAgent.delete(`/api/admin/users/${managedId}`);
    assert.equal(delUser.status, 200);

    // Admin logout clears session
    await adminAgent.post('/api/auth/logout').expect(200);
    await adminAgent.get('/api/auth/me').expect(401);
  });

  it('serves SPA index.html for nested frontend routes (refresh-safe routing)', async () => {
    const res = await request(app).get('/locations/65f000000000000000000001');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/html/);
    assert.match(res.text, /<div id="root"><\/div>/);
  });
});
