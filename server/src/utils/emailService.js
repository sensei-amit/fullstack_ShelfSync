import nodemailer from 'nodemailer';
import { AppError } from '../middleware/errorMiddleware.js';

function isConfigured(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim() !== '...';
}

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!isConfigured(host) || !isConfigured(user) || !isConfigured(pass)) {
    return null;
  }

  return nodemailer.createTransport({
    host: host.trim(),
    port,
    secure: port === 465,
    auth: { user: user.trim(), pass: pass.trim() },
  });
}

/** Verifies SMTP credentials once at startup without crashing the API server. */
export async function verifyEmailTransport() {
  const transporter = createTransporter();
  if (!transporter) {
    console.warn(
      '[ShelfSync Mailer] SMTP is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env.'
    );
    return false;
  }

  try {
    await transporter.verify();
    console.log(`[ShelfSync Mailer] SMTP ready (${process.env.SMTP_HOST.trim()})`);
    return true;
  } catch (err) {
    console.error(`[ShelfSync Mailer] SMTP verification failed: ${err.message}`);
    return false;
  }
}

/** Sends a 6-digit OTP email via configured SMTP; fails clearly if unconfigured. */
export async function sendOtpEmail({ to, otp, purpose }) {
  const transporter = createTransporter();
  if (!transporter) {
    throw new AppError(
      'Email transport (SMTP) is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env.',
      500
    );
  }

  const expiryMinutes = Number(process.env.OTP_EXPIRY_MINUTES) || 10;
  const isReset = purpose === 'PASSWORD_RESET';
  const subject = isReset
    ? 'ShelfSync Password Reset Code'
    : 'Verify Your ShelfSync Email Address';
  const actionLabel = isReset ? 'reset your password' : 'verify your email address';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#0f172a;color:#f8fafc;">
      <div style="font-size:18px;font-weight:700;color:#10b981;margin-bottom:8px;">ShelfSync</div>
      <p style="font-size:14px;color:#cbd5e1;margin:0 0 16px;">Use the 6-digit code below to ${actionLabel}:</p>
      <div style="font-family:monospace;font-size:30px;font-weight:700;letter-spacing:8px;text-align:center;padding:16px;border-radius:12px;background:#1e293b;color:#34d399;">
        ${otp}
      </div>
      <p style="font-size:12px;color:#94a3b8;margin:16px 0 0;">This code expires in ${expiryMinutes} minutes. If you did not request this, ignore this email.</p>
    </div>
  `;

  await transporter.sendMail({
    from: `"ShelfSync" <${process.env.SMTP_USER.trim()}>`,
    to,
    subject,
    text: `Your ShelfSync ${isReset ? 'password reset' : 'verification'} code is ${otp}. It expires in ${expiryMinutes} minutes.`,
    html,
  });
}
