import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendEmail } from '../services/emailService.js';
import { passwordChangedTemplate } from '../services/emailTemplates.js';

const getClientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  res.status(200).json(new ApiResponse(200, { user }, 'Profile fetched successfully'));
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (name !== undefined) user.name = name.trim();
  if (phone !== undefined) user.phone = phone.trim();

  await user.save();

  res.status(200).json(new ApiResponse(200, { user }, 'Profile updated successfully'));
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.password = newPassword;
  await user.save();

  const loginUrl = `${getClientUrl()}/login`;
  const template = passwordChangedTemplate({ name: user.name, loginUrl });
  await sendEmail({
    to: user.email,
    subject: template.subject,
    html: template.html,
  });

  res.status(200).json(new ApiResponse(200, null, 'Password updated successfully'));
});

export const addAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const { label, fullName, phone, street, city, state, postalCode, country, isDefault } = req.body;

  if (isDefault || user.addresses.length === 0) {
    user.addresses.forEach((addr) => {
      addr.isDefault = false;
    });
  }

  user.addresses.push({
    label: label || 'Home',
    fullName,
    phone,
    street,
    city,
    state: state || '',
    postalCode,
    country: country || 'Pakistan',
    isDefault: Boolean(isDefault) || user.addresses.length === 0,
  });

  await user.save();
  res.status(201).json(new ApiResponse(201, { addresses: user.addresses }, 'Address added successfully'));
});

export const updateAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const address = user.addresses.id(req.params.addressId);
  if (!address) {
    throw new ApiError(404, 'Address not found');
  }

  const { label, fullName, phone, street, city, state, postalCode, country, isDefault } = req.body;

  if (isDefault) {
    user.addresses.forEach((addr) => {
      addr.isDefault = false;
    });
  }

  if (label !== undefined) address.label = label;
  if (fullName !== undefined) address.fullName = fullName;
  if (phone !== undefined) address.phone = phone;
  if (street !== undefined) address.street = street;
  if (city !== undefined) address.city = city;
  if (state !== undefined) address.state = state;
  if (postalCode !== undefined) address.postalCode = postalCode;
  if (country !== undefined) address.country = country;
  if (isDefault !== undefined) address.isDefault = Boolean(isDefault);

  await user.save();
  res.status(200).json(new ApiResponse(200, { addresses: user.addresses }, 'Address updated successfully'));
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const address = user.addresses.id(req.params.addressId);
  if (!address) {
    throw new ApiError(404, 'Address not found');
  }

  const wasDefault = address.isDefault;
  address.deleteOne();

  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await user.save();
  res.status(200).json(new ApiResponse(200, { addresses: user.addresses }, 'Address deleted successfully'));
});
