import { Router } from 'express';
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js';
import { categoryValidator } from '../validators/productValidator.js';
import { validateRequest } from '../middlewares/validateMiddleware.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorizeRoles } from '../middlewares/roleMiddleware.js';

const router = Router();

router.get('/', getCategories);
router.post('/', protect, authorizeRoles('admin'), categoryValidator, validateRequest, createCategory);
router.put('/:id', protect, authorizeRoles('admin'), categoryValidator, validateRequest, updateCategory);
router.delete('/:id', protect, authorizeRoles('admin'), deleteCategory);

export default router;
