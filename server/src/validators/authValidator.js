import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const idParamSchema = z.object({
  id: objectIdSchema,
});

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters')
  .max(25, 'Username must be at most 25 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores');

const emailSchema = z.string().trim().email('Valid email is required').toLowerCase();
const otpCodeSchema = z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit number');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  username: usernameSchema,
  email: emailSchema,
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  role: z.enum(['OWNER', 'CASHIER']).default('CASHIER'),
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: otpCodeSchema,
});

export const resendOtpSchema = z.object({
  email: emailSchema,
  purpose: z.enum(['EMAIL_VERIFICATION', 'PASSWORD_RESET']),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(1, 'Google ID token is required'),
});

export const setupUsernameSchema = z.object({
  username: usernameSchema,
  name: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.string().trim().min(2, 'Display name must be at least 2 characters').max(80).optional()
  ),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    otp: otpCodeSchema.optional(),
    resetToken: z.string().min(1).optional(),
    newPassword: z.string().min(6, 'Password must be at least 6 characters').max(100),
  })
  .refine((data) => Boolean(data.resetToken || data.otp), {
    message: 'A valid reset token or 6-digit OTP is required',
  });

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  username: usernameSchema.optional(),
  email: emailSchema,
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  role: z.enum(['OWNER', 'CASHIER']).default('CASHIER'),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  email: emailSchema.optional(),
  role: z.enum(['OWNER', 'CASHIER']).optional(),
  password: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.string().min(6, 'Password must be at least 6 characters').max(100).optional()
  ),
});
