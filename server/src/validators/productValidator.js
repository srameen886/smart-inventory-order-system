import { body } from 'express-validator';

export const categoryValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ min: 2, max: 60 })
    .withMessage('Category name must be between 2 and 60 characters'),
  body('description').optional().trim().isLength({ max: 300 }).withMessage('Description is too long'),
];

export const productValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ max: 140 })
    .withMessage('Product name cannot exceed 140 characters'),
  body('sku')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 40 })
    .withMessage('SKU cannot exceed 40 characters'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('category').notEmpty().withMessage('Category is required'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a non-negative number'),
  body('discountPrice')
    .optional({ nullable: true, checkFalsy: true })
    .isFloat({ min: 0 })
    .withMessage('Discount price must be non-negative'),
  body('stock').isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
  body('lowStockThreshold')
    .optional({ checkFalsy: true })
    .isInt({ min: 0 })
    .withMessage('Low stock threshold must be a non-negative integer'),
];

export const adjustStockValidator = [
  body('quantityChange')
    .isInt()
    .withMessage('Quantity change must be an integer')
    .custom((val) => Number(val) !== 0)
    .withMessage('Quantity change cannot be zero'),
  body('changeType')
    .optional()
    .isIn(['RESTOCK', 'MANUAL_ADJUSTMENT'])
    .withMessage('Invalid change type'),
  body('note').optional().trim().isLength({ max: 250 }),
];
