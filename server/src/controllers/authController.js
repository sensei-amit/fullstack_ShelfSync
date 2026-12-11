import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Otp from '../models/Otp.js';
import { getFirebaseAuth } from '../config/firebaseAdmin.js';
import { sendOtpEmail } from '../utils/emailService.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';

const ACCESS_EXPIRES = '15m';
const REFRESH_EXPIRES = '7d';
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_EXPIRES }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES }
  );
}

function getRefreshCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: REFRESH_MAX_AGE_MS,
    path: '/api/auth',
  };
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    username: user.username || null,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    isEmailVerified: Boolean(user.isEmailVerified),
    needsUsernameSetup: Boolean(user.needsUsernameSetup),
    authProviders: user.authProviders || ['local'],
    avatarUrl: user.avatarUrl || '',
    createdAt: user.createdAt,
  };
}

function issueAuthSession(res, user, statusCode = 200) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());
  return res.status(statusCode).json({
    success: true,
    accessToken,
    user: sanitizeUser(user),
  });
}

function requireFirebaseAuth() {
  const adminAuth = getFirebaseAuth();
  if (!adminAuth) {
    throw new AppError('Firebase Authentication is not configured on the server', 503);
  }
  return adminAuth;
}

async function createAndSendOtp(email, purpose) {
  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiryMinutes = Number(process.env.OTP_EXPIRY_MINUTES) || 10;
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

  await Otp.deleteMany({ email, purpose });
  await Otp.create({ email, otpHash, purpose, attempts: 0, expiresAt });
  await sendOtpEmail({ to: email, otp, purpose });
}

async function verifyOtpRecord(email, otp, purpose) {
  const otpDoc = await Otp.findOne({ email, purpose }).sort({ createdAt: -1 });
  if (!otpDoc || otpDoc.expiresAt <= new Date()) {
    if (otpDoc) await otpDoc.deleteOne();
    throw new AppError('OTP has expired or was not found. Please request a new code.', 400);
  }

  if (otpDoc.attempts >= OTP_MAX_ATTEMPTS) {
    throw new AppError('Too many invalid OTP attempts. Please request a new code.', 429);
  }

  const matched = await bcrypt.compare(otp, otpDoc.otpHash);
  if (!matched) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - otpDoc.attempts);
    throw new AppError(
      remaining > 0
        ? `Invalid verification code (${remaining} attempts remaining)`
        : 'Too many invalid OTP attempts. Please request a new code.',
      400
    );
  }

  return otpDoc;
}

async function createOrLinkFirebaseUser(adminAuth, { email, password, displayName, emailVerified }) {
  try {
    const fbUser = await adminAuth.createUser({ email, password, displayName, emailVerified });
    return { firebaseUid: fbUser.uid, createdInFirebase: true };
  } catch (err) {
    if (err.code === 'auth/email-already-exists') {
      const existingFb = await adminAuth.getUserByEmail(email);
      await adminAuth.updateUser(existingFb.uid, { password, displayName, emailVerified });
      return { firebaseUid: existingFb.uid, createdInFirebase: false };
    }
    throw err;
  }
}

export const register = asyncHandler(async (req, res) => {
  const { name, username, email, password, role } = req.body;

  const existing = await User.findOne({ $or: [{ email }, { username }] }).lean();
  if (existing) {
    const conflictMsg =
      existing.email === email
        ? 'An account with this email already exists'
        : 'This username is already taken';
    throw new AppError(conflictMsg, 409);
  }

  const adminAuth = requireFirebaseAuth();
  const { firebaseUid, createdInFirebase } = await createOrLinkFirebaseUser(adminAuth, {
    email,
    password,
    displayName: name,
    emailVerified: false,
  });

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    await User.create({
      firebaseUid,
      name,
      username,
      email,
      passwordHash,
      role,
      isActive: true,
      isEmailVerified: false,
      needsUsernameSetup: false,
      authProviders: ['local'],
    });
  } catch (dbErr) {
    if (createdInFirebase) {
      await adminAuth.deleteUser(firebaseUid).catch(() => {});
    }
    throw dbErr;
  }

  await createAndSendOtp(email, 'EMAIL_VERIFICATION');

  res.status(201).json({
    success: true,
    requiresEmailVerification: true,
    email,
    message: 'Account created. Enter the 6-digit verification code sent to your email.',
  });
});

export const verifyEmailOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  await verifyOtpRecord(email, otp, 'EMAIL_VERIFICATION');

  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError('Account not found', 404);
  }
  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact the store owner.', 403);
  }

  user.isEmailVerified = true;
  await user.save();

  if (user.firebaseUid) {
    await requireFirebaseAuth().updateUser(user.firebaseUid, { emailVerified: true });
  }

  await Otp.deleteMany({ email, purpose: 'EMAIL_VERIFICATION' });
  return issueAuthSession(res, user, 200);
});

export const resendOtp = asyncHandler(async (req, res) => {
  const { email, purpose } = req.body;

  const latestOtp = await Otp.findOne({ email, purpose }).sort({ createdAt: -1 }).lean();
  if (latestOtp && Date.now() - new Date(latestOtp.createdAt).getTime() < OTP_RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil(
      (OTP_RESEND_COOLDOWN_MS - (Date.now() - new Date(latestOtp.createdAt).getTime())) / 1000
    );
    throw new AppError(`Please wait ${waitSeconds}s before requesting a new code`, 429);
  }

  const user = await User.findOne({ email }).lean();

  if (purpose === 'EMAIL_VERIFICATION') {
    if (!user) {
      throw new AppError('No account found for this email', 404);
    }
    if (user.isEmailVerified) {
      throw new AppError('Email address is already verified', 400);
    }
    await createAndSendOtp(email, purpose);
    return res.json({ success: true, message: 'Verification code resent to your email.' });
  }

  if (user && user.isActive) {
    await createAndSendOtp(email, purpose);
  }
  return res.json({
    success: true,
    message: 'If an account exists for this email, a reset code has been sent.',
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact the store owner.', 403);
  }
  if (!user.isEmailVerified) {
    throw new AppError(
      'Please verify your email address with the 6-digit OTP before signing in.',
      403,
      null,
      'EMAIL_NOT_VERIFIED'
    );
  }

  return issueAuthSession(res, user, 200);
});

export const googleAuth = asyncHandler(async (req, res) => {
  const { idToken } = req.body;
  const adminAuth = requireFirebaseAuth();

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(idToken);
  } catch {
    throw new AppError('Invalid or expired Google sign-in token', 401);
  }

  const email = decoded.email?.trim().toLowerCase();
  if (!email) {
    throw new AppError('Google account did not provide an email address', 400);
  }

  let user = await User.findOne({ $or: [{ firebaseUid: decoded.uid }, { email }] });

  if (user) {
    if (!user.isActive) {
      throw new AppError('Your account has been deactivated. Contact the store owner.', 403);
    }
    if (!user.firebaseUid) user.firebaseUid = decoded.uid;
    if (!user.authProviders.includes('google')) user.authProviders.push('google');
    user.isEmailVerified = true;
    if (decoded.picture) user.avatarUrl = decoded.picture;
    if (!user.username) user.needsUsernameSetup = true;
    await user.save();
  } else {
    user = await User.create({
      firebaseUid: decoded.uid,
      email,
      name: decoded.name || email.split('@')[0],
      avatarUrl: decoded.picture || '',
      role: 'CASHIER',
      isActive: true,
      isEmailVerified: true,
      authProviders: ['google'],
      needsUsernameSetup: true,
    });
  }

  return issueAuthSession(res, user, 200);
});

export const setupUsername = asyncHandler(async (req, res) => {
  const { username, name } = req.body;

  const conflict = await User.findOne({
    username,
    _id: { $ne: req.user._id },
  })
    .select('_id')
    .lean();

  if (conflict) {
    throw new AppError('Username is already taken', 409);
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  user.username = username;
  if (name) user.name = name;
  user.needsUsernameSetup = false;
  await user.save();

  if (user.firebaseUid) {
    const adminAuth = getFirebaseAuth();
    if (adminAuth) {
      await adminAuth.updateUser(user.firebaseUid, { displayName: user.name });
    }
  }

  res.json({ success: true, user: sanitizeUser(user) });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email }).lean();

  if (user && user.isActive) {
    await createAndSendOtp(email, 'PASSWORD_RESET');
  }

  res.json({
    success: true,
    message: 'If an account exists for this email, a 6-digit password reset code has been sent.',
  });
});

export const verifyResetOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  await verifyOtpRecord(email, otp, 'PASSWORD_RESET');

  const resetToken = jwt.sign(
    { sub: email, purpose: 'PASSWORD_RESET' },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: '10m' }
  );

  res.json({ success: true, resetToken });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { email, otp, resetToken, newPassword } = req.body;

  if (resetToken) {
    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.JWT_ACCESS_SECRET);
    } catch {
      throw new AppError('Reset session expired. Please request a new code.', 400);
    }
    if (decoded.purpose !== 'PASSWORD_RESET' || decoded.sub !== email) {
      throw new AppError('Invalid password reset token', 400);
    }
  } else {
    await verifyOtpRecord(email, otp, 'PASSWORD_RESET');
  }

  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError('Account not found', 404);
  }
  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact the store owner.', 403);
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  if (!user.authProviders.includes('local')) {
    user.authProviders.push('local');
  }
  user.isEmailVerified = true;
  await user.save();

  if (user.firebaseUid) {
    await requireFirebaseAuth().updateUser(user.firebaseUid, {
      password: newPassword,
      emailVerified: true,
    });
  }

  await Otp.deleteMany({ email, purpose: 'PASSWORD_RESET' });
  res.json({ success: true, message: 'Password reset successful. Please sign in.' });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) {
    throw new AppError('Refresh token missing', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = await User.findById(decoded.sub);
  if (!user || !user.isActive) {
    throw new AppError('User not found or inactive', 401);
  }

  const accessToken = signAccessToken(user);
  res.json({
    success: true,
    accessToken,
    user: sanitizeUser(user),
  });
});

export const logout = asyncHandler(async (_req, res) => {
  const opts = getRefreshCookieOptions();
  res.clearCookie('refreshToken', {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
  res.json({ success: true, message: 'Logged out' });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: sanitizeUser(req.user),
  });
});

export const getUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
  res.json({ success: true, users });
});

export const createUser = asyncHandler(async (req, res) => {
  const { name, username, email, password, role } = req.body;
  const query = username ? { $or: [{ email }, { username }] } : { email };
  const existing = await User.findOne(query).lean();
  if (existing) {
    throw new AppError(
      existing.email === email
        ? 'An account with this email already exists'
        : 'This username is already taken',
      409
    );
  }

  const adminAuth = getFirebaseAuth();
  let firebaseUid;
  let createdInFirebase = false;

  if (adminAuth) {
    const synced = await createOrLinkFirebaseUser(adminAuth, {
      email,
      password,
      displayName: name,
      emailVerified: true,
    });
    firebaseUid = synced.firebaseUid;
    createdInFirebase = synced.createdInFirebase;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  let user;
  try {
    user = await User.create({
      ...(firebaseUid ? { firebaseUid } : {}),
      ...(username ? { username } : {}),
      name,
      email,
      passwordHash,
      role,
      isEmailVerified: true,
      authProviders: ['local'],
    });
  } catch (dbErr) {
    if (adminAuth && createdInFirebase && firebaseUid) {
      await adminAuth.deleteUser(firebaseUid).catch(() => {});
    }
    throw dbErr;
  }

  res.status(201).json({
    success: true,
    user: sanitizeUser(user),
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (req.user._id.toString() === id && !isActive) {
    throw new AppError('You cannot deactivate your own active owner account', 400);
  }

  const user = await User.findByIdAndUpdate(
    id,
    { isActive },
    { new: true, runValidators: true }
  ).select('-passwordHash');

  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.json({ success: true, user });
});

async function ensureAnotherActiveOwnerExists(excludeId, actionLabel) {
  const otherOwners = await User.countDocuments({
    role: 'OWNER',
    isActive: true,
    _id: { $ne: excludeId },
  });
  if (otherOwners === 0) {
    throw new AppError(`Cannot ${actionLabel} the last active owner account`, 400);
  }
}

export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, email, role, password } = req.body;

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (role && role !== 'OWNER' && user.role === 'OWNER') {
    if (req.user._id.toString() === id) {
      throw new AppError('You cannot demote your own active owner account', 400);
    }
    await ensureAnotherActiveOwnerExists(id, 'demote');
  }

  if (email && email !== user.email) {
    const conflict = await User.findOne({ email, _id: { $ne: id } }).select('_id').lean();
    if (conflict) {
      throw new AppError('An account with this email already exists', 409);
    }
    user.email = email;
  }

  if (name !== undefined) user.name = name;
  if (role !== undefined) user.role = role;
  if (password) {
    user.passwordHash = await bcrypt.hash(password, 10);
  }

  await user.save();

  if (user.firebaseUid) {
    const adminAuth = getFirebaseAuth();
    if (adminAuth) {
      const fbUpdates = {};
      if (email !== undefined) fbUpdates.email = user.email;
      if (name !== undefined) fbUpdates.displayName = user.name;
      if (password) fbUpdates.password = password;
      if (Object.keys(fbUpdates).length > 0) {
        await adminAuth.updateUser(user.firebaseUid, fbUpdates).catch(() => {});
      }
    }
  }

  res.json({ success: true, user: sanitizeUser(user) });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (req.user._id.toString() === id) {
    throw new AppError('You cannot delete your own active owner account', 400);
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (user.role === 'OWNER' && user.isActive) {
    await ensureAnotherActiveOwnerExists(id, 'delete');
  }

  if (user.firebaseUid) {
    const adminAuth = getFirebaseAuth();
    if (adminAuth) {
      await adminAuth.deleteUser(user.firebaseUid).catch(() => {});
    }
  }

  await user.deleteOne();
  res.json({ success: true, message: `Staff account ${user.email} deleted` });
});
