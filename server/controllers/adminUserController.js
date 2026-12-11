/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Admin User CRUD Controller
 * Implements required user CRUD (username & password) while safely supporting
 * email and verification status without breaking the specification's user CRUD flow.
 * - Protects currently logged-in admin from self-deletion
 * - Prevents unauthorized role escalation
 * - Cleans up related records when a user is deleted
 */
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const EmailVerification = require('../models/EmailVerification');
const Comment = require('../models/Comment');
const EventLike = require('../models/EventLike');
const { escapeRegex } = require('../utils/sanitize');

const SALT_ROUNDS = 10;

async function listAdminUsers(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ username: regex }, { email: regex }];
    }

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .sort({ role: 1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return res.status(200).json({
      users: users.map((u) => ({
        _id: u._id,
        username: u.username,
        email: u.email || null,
        role: u.role,
        emailVerified: u.emailVerified,
        favouritesCount: Array.isArray(u.favourites) ? u.favourites.length : 0,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function createAdminUser(req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const email = req.body.email
      ? String(req.body.email).trim().toLowerCase()
      : undefined;
    // Admin-created users default to emailVerified: true so username/password
    // CRUD flows specified in project-specification-2026.pdf work seamlessly.
    const emailVerified =
      req.body.emailVerified !== undefined
        ? Boolean(req.body.emailVerified)
        : true;

    const existingUsername = await User.findOne({ username }).lean();
    if (existingUsername) {
      return res.status(409).json({ error: 'Username already exists.' });
    }

    if (email) {
      const existingEmail = await User.findOne({ email }).lean();
      if (existingEmail) {
        return res.status(409).json({ error: 'Email address already in use.' });
      }
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Security: Admin User CRUD creates standard 'user' accounts only (no unauthorized role escalation)
    const userData = {
      username,
      passwordHash,
      role: 'user',
      emailVerified,
      favourites: [],
    };
    if (email) userData.email = email;

    const created = await User.create(userData);

    return res.status(201).json({
      message: `User "${created.username}" created successfully.`,
      user: {
        _id: created._id,
        username: created.username,
        email: created.email || null,
        role: created.role,
        emailVerified: created.emailVerified,
        createdAt: created.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAdminUser(req, res, next) {
  try {
    const target = await User.findById(req.params.id).select('+passwordHash');
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const isSelf = String(target._id) === String(req.user._id);

    // Security: Prevent unauthorized role changes
    if (req.body.role !== undefined && req.body.role !== target.role) {
      return res.status(403).json({
        error: 'Role changes are not permitted through this endpoint.',
      });
    }

    if (req.body.username !== undefined) {
      const nextUsername = String(req.body.username).trim();
      if (nextUsername !== target.username) {
        const conflict = await User.findOne({
          username: nextUsername,
          _id: { $ne: target._id },
        }).lean();
        if (conflict) {
          return res.status(409).json({ error: 'Username already exists.' });
        }
        target.username = nextUsername;
      }
    }

    if (req.body.email !== undefined) {
      const nextEmail = String(req.body.email || '')
        .trim()
        .toLowerCase();
      if (!nextEmail) {
        target.email = undefined;
      } else if (nextEmail !== target.email) {
        const conflict = await User.findOne({
          email: nextEmail,
          _id: { $ne: target._id },
        }).lean();
        if (conflict) {
          return res.status(409).json({ error: 'Email address already in use.' });
        }
        target.email = nextEmail;
      }
    }

    if (req.body.password) {
      target.passwordHash = await bcrypt.hash(String(req.body.password), SALT_ROUNDS);
    }

    if (req.body.emailVerified !== undefined) {
      if (isSelf && req.body.emailVerified === false) {
        return res.status(400).json({
          error: 'You cannot mark your own active admin account as unverified.',
        });
      }
      target.emailVerified = Boolean(req.body.emailVerified);
    }

    await target.save();

    return res.status(200).json({
      message: `User "${target.username}" updated successfully.`,
      user: {
        _id: target._id,
        username: target.username,
        email: target.email || null,
        role: target.role,
        emailVerified: target.emailVerified,
        updatedAt: target.updatedAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteAdminUser(req, res, next) {
  try {
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (String(target._id) === String(req.user._id)) {
      return res.status(400).json({
        error: 'You cannot delete your own currently logged-in administrator account.',
      });
    }

    if (target.role === 'admin') {
      return res.status(403).json({
        error: 'Deleting administrator accounts is not permitted.',
      });
    }

    await Promise.all([
      EmailVerification.deleteMany({ user: target._id }),
      EventLike.deleteMany({ user: target._id }),
      Comment.deleteMany({ user: target._id }),
      User.deleteOne({ _id: target._id }),
    ]);

    return res.status(200).json({
      message: `User "${target.username}" and associated records deleted successfully.`,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAdminUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
};
