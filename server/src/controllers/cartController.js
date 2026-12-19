import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const buildCartResponse = async (cartDoc) => {
  if (!cartDoc) {
    return { items: [], subtotal: 0, totalItems: 0 };
  }

  await cartDoc.populate({
    path: 'items.product',
    select: 'name sku slug price discountPrice stock unit images isActive lowStockThreshold',
  });

  const validItems = [];
  let changed = false;

  for (const item of cartDoc.items) {
    if (!item.product || !item.product.isActive) {
      changed = true;
      continue;
    }
    const maxStock = item.product.stock;
    if (maxStock <= 0) {
      // Keep out-of-stock item flagged or remove if 0? Let's keep visible with warning or cap cleanly.
      validItems.push({
        product: item.product,
        quantity: item.quantity,
        unitPrice: item.product.effectivePrice,
        subtotal: 0,
        outOfStock: true,
      });
    } else {
      const clampedQty = Math.min(item.quantity, maxStock);
      if (clampedQty !== item.quantity) {
        item.quantity = clampedQty;
        changed = true;
      }
      const unitPrice = item.product.effectivePrice;
      validItems.push({
        product: item.product,
        quantity: clampedQty,
        unitPrice,
        subtotal: Number((unitPrice * clampedQty).toFixed(2)),
        outOfStock: false,
      });
    }
  }

  if (changed) {
    cartDoc.items = cartDoc.items.filter((i) => i.product && i.product.isActive);
    await cartDoc.save();
  }

  const subtotal = Number(
    validItems.reduce((sum, i) => sum + (i.outOfStock ? 0 : i.subtotal), 0).toFixed(2)
  );
  const totalItems = validItems.reduce((sum, i) => sum + i.quantity, 0);

  return { items: validItems, subtotal, totalItems };
};

export const getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  const data = await buildCartResponse(cart);
  res.status(200).json(new ApiResponse(200, data, 'Cart fetched successfully'));
});

export const addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const qty = Math.max(1, Number(quantity) || 1);

  const product = await Product.findById(productId);
  if (!product || !product.isActive) {
    throw new ApiError(404, 'Product not found or unavailable');
  }
  if (product.stock <= 0) {
    throw new ApiError(400, `"${product.name}" is currently out of stock`);
  }

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = new Cart({ user: req.user._id, items: [] });
  }

  const existingIndex = cart.items.findIndex(
    (item) => item.product.toString() === productId.toString()
  );

  if (existingIndex > -1) {
    const newQty = cart.items[existingIndex].quantity + qty;
    if (newQty > product.stock) {
      throw new ApiError(
        400,
        `Cannot add more. Only ${product.stock} unit(s) of "${product.name}" available in stock.`
      );
    }
    cart.items[existingIndex].quantity = newQty;
  } else {
    if (qty > product.stock) {
      throw new ApiError(
        400,
        `Only ${product.stock} unit(s) of "${product.name}" available in stock.`
      );
    }
    cart.items.push({ product: product._id, quantity: qty });
  }

  await cart.save();
  const data = await buildCartResponse(cart);
  res.status(200).json(new ApiResponse(200, data, 'Item added to cart'));
});

export const updateCartItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const qty = Number(req.body.quantity);

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    throw new ApiError(404, 'Cart not found');
  }

  const existingIndex = cart.items.findIndex(
    (item) => item.product.toString() === productId.toString()
  );
  if (existingIndex === -1) {
    throw new ApiError(404, 'Item not found in cart');
  }

  if (!Number.isFinite(qty) || qty <= 0) {
    cart.items.splice(existingIndex, 1);
  } else {
    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      cart.items.splice(existingIndex, 1);
    } else if (qty > product.stock) {
      throw new ApiError(400, `Only ${product.stock} unit(s) available in stock`);
    } else {
      cart.items[existingIndex].quantity = Math.floor(qty);
    }
  }

  await cart.save();
  const data = await buildCartResponse(cart);
  res.status(200).json(new ApiResponse(200, data, 'Cart updated successfully'));
});

export const removeCartItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const cart = await Cart.findOne({ user: req.user._id });

  if (cart) {
    cart.items = cart.items.filter((item) => item.product.toString() !== productId.toString());
    await cart.save();
  }

  const data = await buildCartResponse(cart);
  res.status(200).json(new ApiResponse(200, data, 'Item removed from cart'));
});

export const mergeGuestCart = asyncHandler(async (req, res) => {
  const { items = [] } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    const cart = await Cart.findOne({ user: req.user._id });
    const data = await buildCartResponse(cart);
    return res.status(200).json(new ApiResponse(200, data, 'Cart synced'));
  }

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = new Cart({ user: req.user._id, items: [] });
  }

  for (const guestItem of items) {
    if (!guestItem?.productId) continue;
    const product = await Product.findById(guestItem.productId);
    if (!product || !product.isActive || product.stock <= 0) continue;

    const addQty = Math.max(1, Number(guestItem.quantity) || 1);
    const idx = cart.items.findIndex(
      (i) => i.product.toString() === product._id.toString()
    );
    if (idx > -1) {
      cart.items[idx].quantity = Math.min(product.stock, cart.items[idx].quantity + addQty);
    } else {
      cart.items.push({ product: product._id, quantity: Math.min(product.stock, addQty) });
    }
  }

  await cart.save();
  const data = await buildCartResponse(cart);
  res.status(200).json(new ApiResponse(200, data, 'Guest cart merged successfully'));
});

export const clearCart = asyncHandler(async (req, res) => {
  await Cart.findOneAndUpdate({ user: req.user._id }, { $set: { items: [] } });
  res.status(200).json(
    new ApiResponse(200, { items: [], subtotal: 0, totalItems: 0 }, 'Cart cleared')
  );
});
