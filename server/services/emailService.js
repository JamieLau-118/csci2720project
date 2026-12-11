/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Email Delivery Service
 * - Supports EMAIL_MODE=console (local development only; never auto-enabled in production)
 * - Supports EMAIL_MODE=smtp using Nodemailer with plaintext + clean HTML templates
 */
const nodemailer = require('nodemailer');
const env = require('../config/env');

let cachedTransporter = null;

function getSmtpTransporter() {
  if (cachedTransporter) return cachedTransporter;

  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    throw new Error(
      'SMTP is not fully configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env, or set EMAIL_MODE=console for local development.'
    );
  }

  cachedTransporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
  return cachedTransporter;
}

function buildVerificationEmail({ username, code, expiryMinutes }) {
  const subject = 'HK Sports Explorer — Your Email Verification Code';

  const text = [
    `Hello ${username},`,
    '',
    'Thank you for registering with HK Sports Explorer.',
    '',
    `Your 6-digit email verification code is: ${code}`,
    '',
    `This code will expire in ${expiryMinutes} minutes and can only be used once.`,
    'For your security, do not share this code with anyone.',
    '',
    'If you did not create this account, you can safely ignore this email.',
  ].join('\n');

  const html = `
<!DOCTYPE html>
<html lang="en">
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f4f6f9; margin:0; padding:24px; color:#1e293b;">
  <div style="max-width:520px; margin:0 auto; background:#ffffff; border-radius:12px; padding:32px; border:1px solid #e2e8f0;">
    <h1 style="margin:0 0 12px; font-size:20px; color:#0f766e;">HK Sports Explorer</h1>
    <p style="margin:0 0 16px; line-height:1.6;">Hello <strong>${username}</strong>,</p>
    <p style="margin:0 0 20px; line-height:1.6;">Please enter the following 6-digit verification code to confirm your email address and activate your account:</p>
    <div style="background:#f0fdfa; border:2px dashed #0d9488; border-radius:10px; padding:18px; text-align:center; margin:0 0 20px;">
      <span style="font-size:32px; font-weight:700; letter-spacing:8px; color:#0f766e; font-family:monospace;">${code}</span>
    </div>
    <p style="margin:0 0 10px; font-size:14px; color:#475569;">
      This code expires in <strong>${expiryMinutes} minutes</strong> and can only be used once.
    </p>
    <p style="margin:0 0 16px; font-size:14px; color:#b91c1c;">
      <strong>Security notice:</strong> Do not share this verification code with anyone.
    </p>
    <hr style="border:none; border-top:1px solid #e2e8f0; margin:20px 0;" />
    <p style="margin:0; font-size:12px; color:#64748b;">
      If you did not request this account, please ignore this email.
    </p>
  </div>
</body>
</html>`.trim();

  return { subject, text, html };
}

/**
 * Sends a verification code email according to EMAIL_MODE.
 * Never returns the code in any API response or logs it in production.
 */
async function sendVerificationCodeEmail({ to, username, code, expiryMinutes }) {
  const { subject, text, html } = buildVerificationEmail({
    username,
    code,
    expiryMinutes,
  });

  if (env.emailMode === 'console') {
    if (env.isProduction) {
      throw new Error('Console email mode is forbidden in production.');
    }
    if (!env.isTest) {
      console.log('\n============================================================');
      console.log(' [DEVELOPMENT ONLY - EMAIL_MODE=console]');
      console.log(` To:      ${to}`);
      console.log(` User:    ${username}`);
      console.log(` Subject: ${subject}`);
      console.log(` Code:    ${code}`);
      console.log(` Expires: ${expiryMinutes} minutes`);
      console.log(' Notice:  This output is printed ONLY in local console mode.');
      console.log('============================================================\n');
    }
    return { delivered: true, mode: 'console' };
  }

  if (env.emailMode === 'smtp') {
    const transporter = getSmtpTransporter();
    await transporter.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true, mode: 'smtp' };
  }

  throw new Error(
    `Unsupported EMAIL_MODE "${env.emailMode}". Supported modes: "console" (development) or "smtp".`
  );
}

module.exports = {
  sendVerificationCodeEmail,
  buildVerificationEmail,
};
