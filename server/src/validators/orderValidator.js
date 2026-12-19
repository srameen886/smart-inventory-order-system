import { body } from 'express-validator';
import { ORDER_STATUSES } from '../models/Order.js';

export const placeOrderValidator = [
  body('shippingAddress.fullName').trim().notEmpty().withMessage('Recipient full name is required'),
  body('shippingAddress.phone').trim().notEmpty().withMessage('Phone number is required'),
  body('shippingAddress.street').trim().notEmpty().withMessage('Street address is required'),
  body('shippingAddress.city').trim().notEmpty().withMessage('City is required'),
  body('shippingAddress.postalCode').trim().notEmpty().withMessage('Postal code is required'),
  body('paymentMethod')
    .optional()
    .isIn(['COD', 'ONLINE_DEMO'])
    .withMessage('Invalid payment method'),
  body('notes').optional().trim().isLength({ max: 500 }),
];

export const updateOrderStatusValidator = [
  body('orderStatus')
    .isIn(ORDER_STATUSES)
    .withMessage(`Order status must be one of: ${ORDER_STATUSES.join(', ')}`),
  body('note').optional().trim().isLength({ max: 300 }),
];
