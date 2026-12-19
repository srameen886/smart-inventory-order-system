import { Router } from 'express';
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadStandaloneProductImage,
  deleteStandaloneProductImage,
} from '../controllers/productController.js';
import { productValidator } from '../validators/productValidator.js';
import { validateRequest } from '../middlewares/validateMiddleware.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorizeRoles } from '../middlewares/roleMiddleware.js';
import { uploadProductImage, uploadProductImages } from '../middlewares/uploadMiddleware.js';

const router = Router();

router.get('/', getProducts);
router.get('/:id', getProductById);

router.post(
  '/upload-image',
  protect,
  authorizeRoles('admin'),
  uploadProductImage,
  uploadStandaloneProductImage
);
router.post(
  '/delete-image',
  protect,
  authorizeRoles('admin'),
  deleteStandaloneProductImage
);

router.post(
  '/',
  protect,
  authorizeRoles('admin'),
  uploadProductImages,
  productValidator,
  validateRequest,
  createProduct
);
router.put(
  '/:id',
  protect,
  authorizeRoles('admin'),
  uploadProductImages,
  productValidator,
  validateRequest,
  updateProduct
);
router.delete('/:id', protect, authorizeRoles('admin'), deleteProduct);

export default router;
