import { Router } from 'express';
import {
  getDashboardStats,
  getAllUsers,
  getUserById,
  updateUserStatus,
  deleteUser,
} from '../controllers/adminController.js';
import {
  getAllOrders,
  updateOrderStatus,
  updatePaymentStatus,
} from '../controllers/orderController.js';
import { updateOrderStatusValidator } from '../validators/orderValidator.js';
import { validateRequest } from '../middlewares/validateMiddleware.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorizeRoles } from '../middlewares/roleMiddleware.js';

const router = Router();

router.use(protect, authorizeRoles('admin'));

// Dashboard & Sales Stats
router.get('/dashboard', getDashboardStats);

// User / Customer Management
router.get('/users', getAllUsers);
router.get('/users/:id', getUserById);
router.patch('/users/:id/status', updateUserStatus);
router.delete('/users/:id', deleteUser);

// Order Management
router.get('/orders', getAllOrders);
router.patch('/orders/:id/status', updateOrderStatusValidator, validateRequest, updateOrderStatus);
router.patch('/orders/:id/payment', updatePaymentStatus);

export default router;
