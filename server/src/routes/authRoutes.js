import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  register,
  verifyEmailOtp,
  resendOtp,
  login,
  googleAuth,
  setupUsername,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  refresh,
  logout,
  getMe,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  updateUserStatus,
} from '../controllers/authController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  registerSchema,
  verifyOtpSchema,
  resendOtpSchema,
  loginSchema,
  googleAuthSchema,
  setupUsernameSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  idParamSchema,
} from '../validators/authValidator.js';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const router = express.Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/verify-email-otp', authLimiter, validate({ body: verifyOtpSchema }), verifyEmailOtp);
router.post('/resend-otp', authLimiter, validate({ body: resendOtpSchema }), resendOtp);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/google', authLimiter, validate({ body: googleAuthSchema }), googleAuth);
router.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), forgotPassword);
router.post('/verify-reset-otp', authLimiter, validate({ body: verifyOtpSchema }), verifyResetOtp);
router.post('/reset-password', authLimiter, validate({ body: resetPasswordSchema }), resetPassword);
router.post('/setup-username', protect, validate({ body: setupUsernameSchema }), setupUsername);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', protect, getMe);

export const userRouter = express.Router();
userRouter.use(protect, authorize('OWNER'));
userRouter.get('/', getUsers);
userRouter.post('/', validate({ body: createUserSchema }), createUser);
userRouter.put(
  '/:id',
  validate({ params: idParamSchema, body: updateUserSchema }),
  updateUser
);
userRouter.delete('/:id', validate({ params: idParamSchema }), deleteUser);
userRouter.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: updateUserStatusSchema }),
  updateUserStatus
);

export default router;
