import { Router } from 'express';
import {
  getProfile,
  updateProfile,
  changePassword,
  addAddress,
  updateAddress,
  deleteAddress,
} from '../controllers/userController.js';
import {
  updateProfileValidator,
  changePasswordValidator,
  addressValidator,
} from '../validators/authValidator.js';
import { validateRequest } from '../middlewares/validateMiddleware.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', updateProfileValidator, validateRequest, updateProfile);
router.put('/change-password', changePasswordValidator, validateRequest, changePassword);

router.post('/addresses', addressValidator, validateRequest, addAddress);
router.put('/addresses/:addressId', addressValidator, validateRequest, updateAddress);
router.delete('/addresses/:addressId', deleteAddress);

export default router;
