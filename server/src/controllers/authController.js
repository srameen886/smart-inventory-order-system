import crypto from 'crypto';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signAuthToken } from '../services/tokenService.js';
import { sendEmail } from '../services/emailService.js';
import {
  verifyEmailTemplate,
  verificationSuccessTemplate,
  resetPasswordTemplate,
  passwordChangedTemplate,
} from '../services/emailTemplates.js';

const getClientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  addresses: user.addresses || [],
  isVerified: user.isVerified,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const user = new User({
    name,
    email: email.toLowerCase(),
    password,
    phone: phone || '',
    role: 'customer',
    isVerified: false,
  });

  const rawToken = user.createVerificationToken();
  await user.save();

  const verifyUrl = `${getClientUrl()}/verify-email?token=${rawToken}`;
  const template = verifyEmailTemplate({ name: user.name, verifyUrl });
  const mailResult = await sendEmail({
    to: user.email,
    subject: template.subject,
    html: template.html,
  });

  res.status(201).json(
    new ApiResponse(
      201,
      {
        email: user.email,
        emailSent: mailResult.sent,
      },
      'Registration successful! Please check your email to verify your account.'
    )
  );
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const token = req.body.token || req.query.token;
  if (!token) {
    throw new ApiError(400, 'Verification token is required');
  }

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    verificationToken: hashedToken,
    verificationTokenExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new ApiError(400, 'Verification link is invalid or has expired');
  }

  user.isVerified = true;
  user.verificationToken = undefined;
  user.verificationTokenExpires = undefined;
  await user.save();

  const loginUrl = `${getClientUrl()}/login`;
  const template = verificationSuccessTemplate({ name: user.name, loginUrl });
  await sendEmail({
    to: user.email,
    subject: template.subject,
    html: template.html,
  });

  res.status(200).json(
    new ApiResponse(200, { verified: true }, 'Email verified successfully! You can now log in.')
  );
});

export const resendVerification = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (!user) {
    return res
      .status(200)
      .json(new ApiResponse(200, null, 'If that email exists and is unverified, a verification link has been sent.'));
  }

  if (user.isVerified) {
    throw new ApiError(400, 'This email address is already verified. You can log in.');
  }

  const rawToken = user.createVerificationToken();
  await user.save();

  const verifyUrl = `${getClientUrl()}/verify-email?token=${rawToken}`;
  const template = verifyEmailTemplate({ name: user.name, verifyUrl });
  await sendEmail({
    to: user.email,
    subject: template.subject,
    html: template.html,
  });

  res
    .status(200)
    .json(new ApiResponse(200, null, 'A new verification link has been sent to your email.'));
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Please contact support.');
  }

  if (!user.isVerified) {
    throw new ApiError(
      403,
      'Email not verified. Please verify your email before logging in.',
      [{ field: 'isVerified', message: 'EMAIL_NOT_VERIFIED' }]
    );
  }

  const token = signAuthToken(user);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        token,
        user: sanitizeUser(user),
      },
      'Logged in successfully'
    )
  );
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (user && user.isActive) {
    const rawToken = user.createPasswordResetToken();
    await user.save();

    const resetUrl = `${getClientUrl()}/reset-password?token=${rawToken}`;
    const template = resetPasswordTemplate({ name: user.name, resetUrl });
    await sendEmail({
      to: user.email,
      subject: template.subject,
      html: template.html,
    });
  }

  res.status(200).json(
    new ApiResponse(
      200,
      null,
      'If an account with that email exists, a password reset link has been sent.'
    )
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new ApiError(400, 'Password reset link is invalid or has expired');
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  const loginUrl = `${getClientUrl()}/login`;
  const template = passwordChangedTemplate({ name: user.name, loginUrl });
  await sendEmail({
    to: user.email,
    subject: template.subject,
    html: template.html,
  });

  res.status(200).json(
    new ApiResponse(
      200,
      { reset: true },
      'Password reset successfully! A confirmation email has been sent.'
    )
  );
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponse(200, { user: sanitizeUser(req.user) }, 'Authenticated user'));
});
