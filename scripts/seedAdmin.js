/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members: 
 *
 * Secure Admin & Optional Demo User Seeder
 * Uses environment variables (never hard-coded production credentials).
 * Idempotent: creates or updates the seeded admin account safely.
 */
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { connectDB, disconnectDB } = require('../server/config/db');
const User = require('../server/models/User');

const SALT_ROUNDS = 10;

async function seedAccounts() {
  const adminUsername = (process.env.SEED_ADMIN_USERNAME || '').trim();
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || '';

  if (!adminUsername || !adminPassword) {
    throw new Error(
      'SEED_ADMIN_USERNAME and SEED_ADMIN_PASSWORD must be set in .env before running "npm run seed". See .env.example.'
    );
  }
  if (adminPassword.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters long.');
  }

  await connectDB();

  const adminHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);
  const adminUpdate = {
    username: adminUsername,
    passwordHash: adminHash,
    role: 'admin',
    emailVerified: true,
  };
  if (adminEmail) {
    adminUpdate.email = adminEmail;
  }

  await User.findOneAndUpdate(
    { username: adminUsername },
    { $set: adminUpdate },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`[seed] Admin account ensured: username="${adminUsername}" (verified=true)`);

  // Optional demo standard user if configured in .env
  const demoUsername = (process.env.SEED_DEMO_USER_USERNAME || '').trim();
  const demoEmail = (process.env.SEED_DEMO_USER_EMAIL || '').trim().toLowerCase();
  const demoPassword = process.env.SEED_DEMO_USER_PASSWORD || '';

  if (demoUsername && demoPassword) {
    if (demoPassword.length < 8) {
      throw new Error('SEED_DEMO_USER_PASSWORD must be at least 8 characters long.');
    }
    const demoHash = await bcrypt.hash(demoPassword, SALT_ROUNDS);
    const demoUpdate = {
      username: demoUsername,
      passwordHash: demoHash,
      role: 'user',
      emailVerified: true,
    };
    if (demoEmail) {
      demoUpdate.email = demoEmail;
    }

    await User.findOneAndUpdate(
      { username: demoUsername },
      { $set: demoUpdate },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    console.log(
      `[seed] Demo user account ensured: username="${demoUsername}" (verified=true)`
    );
  }
}

if (require.main === module) {
  seedAccounts()
    .then(() => disconnectDB())
    .catch(async (err) => {
      console.error(`[seed] Error: ${err.message}`);
      await disconnectDB();
      process.exit(1);
    });
}

module.exports = { seedAccounts };
