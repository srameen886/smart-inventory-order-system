import { Router } from 'express';
import {
  register,
  verifyEmail,
  resendVerification,
  login,
  forgotPassword,
  resetPassword,
  getMe,
} from '../controllers/authController.js';
import {
  registerValidator,
  loginValidator,
  emailOnlyValidator,
  resetPasswordValidator,
} from '../validators/authValidator.js';
import { validateRequest } from '../middlewares/validateMiddleware.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authRateLimiter, emailRateLimiter } from '../middlewares/rateLimitMiddleware.js';

const router = Router();

router.post('/register', authRateLimiter, registerValidator, validateRequest, register);
router.post('/verify-email', verifyEmail);
router.get('/verify-email', verifyEmail);
router.post('/resend-verification', emailRateLimiter, emailOnlyValidator, validateRequest, resendVerification);
router.post('/login', authRateLimiter, loginValidator, validateRequest, login);
router.post('/forgot-password', emailRateLimiter, emailOnlyValidator, validateRequest, forgotPassword);
router.post('/reset-password', authRateLimiter, resetPasswordValidator, validateRequest, resetPassword);
router.get('/me', protect, getMe);

export default router;
