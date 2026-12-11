/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Authentication & Email Verification Controller
 */
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const User = require('../models/User');
const EmailVerification = require('../models/EmailVerification');
const { sendVerificationCodeEmail } = require('../services/emailService');
const {
  generateVerificationCode,
  hashVerificationCode,
  verifyVerificationCode,
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
} = require('../utils/tokens');

const SALT_ROUNDS = 10;

async function issueVerificationCodeForUser(user, resendCount = 0) {
  // Invalidate all previously active codes for this user
  await EmailVerification.updateMany(
    { user: user._id, invalidated: false, usedAt: null },
    { $set: { invalidated: true } }
  );

  const code = generateVerificationCode();
  const codeHash = hashVerificationCode(code, user._id);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + env.verificationExpiryMinutes * 60 * 1000
  );

  const verificationRecord = await EmailVerification.create({
    user: user._id,
    email: user.email,
    codeHash,
    expiresAt,
    attempts: 0,
    maxAttempts: env.verificationMaxAttempts,
    resendCount,
    lastSentAt: now,
  });

  await sendVerificationCodeEmail({
    to: user.email,
    username: user.username,
    code,
    expiryMinutes: env.verificationExpiryMinutes,
  });

  return verificationRecord;
}

async function signup(req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();
    const password = String(req.body.password || '');

    const existingUsername = await User.findOne({ username }).lean();
    if (existingUsername) {
      return res.status(409).json({
        error: 'That username is already taken. Please choose another.',
      });
    }

    const existingEmail = await User.findOne({ email }).lean();
    if (existingEmail) {
      return res.status(409).json({
        error: 'An account with that email address already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Security: NEVER trust a role supplied by the client
    const user = await User.create({
      username,
      email,
      passwordHash,
      role: 'user',
      emailVerified: false,
      favourites: [],
    });

    try {
      await issueVerificationCodeForUser(user, 0);
    } catch (emailErr) {
      // Clean up unverified account if email dispatch fails so user isn't stuck
      await EmailVerification.deleteMany({ user: user._id });
      await User.deleteOne({ _id: user._id });
      return res.status(503).json({
        error:
          'Unable to send verification email right now. Please check email configuration or try again later.',
      });
    }

    return res.status(201).json({
      message:
        'Account created. Please enter the 6-digit verification code sent to your email address.',
      verificationRequired: true,
      email: user.email,
      username: user.username,
      expiresInMinutes: env.verificationExpiryMinutes,
      resendCooldownSeconds: env.verificationResendCooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyEmail(req, res, next) {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();
    const code = String(req.body.code || '').trim();

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({
        error: 'Invalid verification request or code.',
      });
    }

    if (user.emailVerified) {
      return res.status(200).json({
        message: 'Email is already verified. You can log in now.',
        alreadyVerified: true,
      });
    }

    const record = await EmailVerification.findOne({
      user: user._id,
      invalidated: false,
      usedAt: null,
    }).sort({ createdAt: -1 });

    if (!record) {
      return res.status(400).json({
        error: 'No active verification code found. Please request a new code.',
        code: 'NO_ACTIVE_CODE',
      });
    }

    const now = new Date();
    if (record.expiresAt.getTime() < now.getTime()) {
      record.invalidated = true;
      await record.save();
      return res.status(400).json({
        error: 'This verification code has expired. Please request a new code.',
        code: 'CODE_EXPIRED',
      });
    }

    if (record.attempts >= record.maxAttempts) {
      record.invalidated = true;
      await record.save();
      return res.status(429).json({
        error:
          'Maximum verification attempts reached for this code. Please request a new code.',
        code: 'MAX_ATTEMPTS_EXCEEDED',
      });
    }

    const isMatch = verifyVerificationCode(code, user._id, record.codeHash);
    if (!isMatch) {
      record.attempts += 1;
      const exhausted = record.attempts >= record.maxAttempts;
      if (exhausted) {
        record.invalidated = true;
      }
      await record.save();

      const remaining = Math.max(0, record.maxAttempts - record.attempts);
      return res.status(exhausted ? 429 : 400).json({
        error: exhausted
          ? 'Maximum verification attempts exceeded. Please request a new verification code.'
          : `Incorrect verification code. ${remaining} attempt(s) remaining.`,
        code: exhausted ? 'MAX_ATTEMPTS_EXCEEDED' : 'INVALID_CODE',
        attemptsRemaining: remaining,
      });
    }

    // Valid one-time code: mark used, verify user, invalidate any remaining records
    record.usedAt = now;
    await record.save();
    await EmailVerification.updateMany(
      { user: user._id, _id: { $ne: record._id }, invalidated: false, usedAt: null },
      { $set: { invalidated: true } }
    );

    user.emailVerified = true;
    await user.save();

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      message: 'Email verified successfully. Welcome to HK Sports Explorer!',
      user: {
        id: user._id,
        username: user.username,
        email: user.email || null,
        role: user.role,
        emailVerified: user.emailVerified,
        favourites: user.favourites,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function resendVerificationCode(req, res, next) {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json({
        message:
          'If an unverified account exists for this email, a new verification code has been sent.',
      });
    }

    if (user.emailVerified) {
      return res.status(400).json({
        error: 'This account is already verified. Please log in.',
        code: 'ALREADY_VERIFIED',
      });
    }

    const latest = await EmailVerification.findOne({ user: user._id }).sort({
      createdAt: -1,
    });

    if (latest && latest.lastSentAt) {
      const elapsedSeconds = Math.floor(
        (Date.now() - latest.lastSentAt.getTime()) / 1000
      );
      if (elapsedSeconds < env.verificationResendCooldownSeconds) {
        const retryAfterSeconds =
          env.verificationResendCooldownSeconds - elapsedSeconds;
        return res.status(429).json({
          error: `Please wait ${retryAfterSeconds} second(s) before requesting another verification code.`,
          code: 'RESEND_COOLDOWN',
          retryAfterSeconds,
        });
      }
    }

    const nextResendCount = latest ? latest.resendCount + 1 : 1;
    await issueVerificationCodeForUser(user, nextResendCount);

    return res.status(200).json({
      message: 'A new 6-digit verification code has been sent to your email.',
      expiresInMinutes: env.verificationExpiryMinutes,
      resendCooldownSeconds: env.verificationResendCooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Allows a user who entered the wrong email address during signup to cancel
 * their unverified pending account (after proving password knowledge) and restart signup.
 */
async function restartSignup(req, res, next) {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();
    const password = String(req.body.password || '');

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || user.emailVerified) {
      return res.status(400).json({
        error: 'Unable to restart signup with the provided credentials.',
      });
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return res.status(400).json({
        error: 'Unable to restart signup with the provided credentials.',
      });
    }

    await EmailVerification.deleteMany({ user: user._id });
    await User.deleteOne({ _id: user._id });

    return res.status(200).json({
      message:
        'Pending unverified signup cancelled. You may now sign up again with the correct email address.',
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');

    const user = await User.findOne({ username }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        error: 'Invalid username or password.',
      });
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return res.status(401).json({
        error: 'Invalid username or password.',
      });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        error:
          'Your email address is not verified yet. Please enter your confirmation code to continue.',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email || null,
      });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      message: 'Logged in successfully.',
      user: {
        id: user._id,
        username: user.username,
        email: user.email || null,
        role: user.role,
        emailVerified: user.emailVerified,
        favourites: user.favourites,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({ message: 'Logged out successfully.' });
}

async function me(req, res) {
  const user = req.user;
  return res.status(200).json({
    user: {
      id: user._id,
      username: user.username,
      email: user.email || null,
      role: user.role,
      emailVerified: user.emailVerified,
      favourites: user.favourites,
    },
  });
}

module.exports = {
  signup,
  verifyEmail,
  resendVerificationCode,
  restartSignup,
  login,
  logout,
  me,
};
