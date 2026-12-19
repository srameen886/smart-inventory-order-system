import { Router } from 'express';
import {
  getInventoryOverview,
  getLowStockProducts,
  adjustStock,
  getInventoryLogs,
} from '../controllers/inventoryController.js';
import { adjustStockValidator } from '../validators/productValidator.js';
import { validateRequest } from '../middlewares/validateMiddleware.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorizeRoles } from '../middlewares/roleMiddleware.js';

const router = Router();

router.use(protect, authorizeRoles('admin'));

router.get('/overview', getInventoryOverview);
router.get('/low-stock', getLowStockProducts);
router.get('/logs', getInventoryLogs);
router.patch('/:productId/adjust', adjustStockValidator, validateRequest, adjustStock);

export default router;
