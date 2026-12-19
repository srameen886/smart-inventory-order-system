import { Router } from 'express';
import {
  placeOrder,
  getMyOrders,
  getOrderById,
  cancelMyOrder,
} from '../controllers/orderController.js';
import { placeOrderValidator } from '../validators/orderValidator.js';
import { validateRequest } from '../middlewares/validateMiddleware.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(protect);

router.post('/', placeOrderValidator, validateRequest, placeOrder);
router.get('/my-orders', getMyOrders);
router.get('/:id', getOrderById);
router.patch('/:id/cancel', cancelMyOrder);

export default router;
