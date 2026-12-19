import crypto from 'crypto';
import { Order, ORDER_STATUSES } from '../models/Order.js';
import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  deductStockForOrderItems,
  recordOrderPlacementLogs,
  restoreStockForOrder,
} from '../services/inventoryService.js';
import { sendEmail } from '../services/emailService.js';
import {
  orderConfirmationTemplate,
  orderStatusUpdateTemplate,
} from '../services/emailTemplates.js';

const generateOrderNumber = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
};

export const placeOrder = asyncHandler(async (req, res) => {
  const { shippingAddress, paymentMethod = 'COD', notes = '', items: bodyItems } = req.body;

  let requestedItems = [];
  if (Array.isArray(bodyItems) && bodyItems.length > 0) {
    requestedItems = bodyItems.map((i) => ({
      product: i.productId || i.product,
      quantity: Math.max(1, Number(i.quantity) || 1),
    }));
  } else {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart || cart.items.length === 0) {
      throw new ApiError(400, 'Your cart is empty');
    }
    requestedItems = cart.items.map((i) => ({
      product: i.product,
      quantity: i.quantity,
    }));
  }

  // Merge duplicate product IDs if any
  const mergedMap = new Map();
  for (const entry of requestedItems) {
    const key = entry.product.toString();
    mergedMap.set(key, (mergedMap.get(key) || 0) + entry.quantity);
  }

  const normalizedItems = Array.from(mergedMap.entries()).map(([product, quantity]) => ({
    product,
    quantity,
  }));

  // Fetch authoritative product details & compute server-side pricing
  const productIds = normalizedItems.map((i) => i.product);
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const orderItems = [];
  let subtotal = 0;

  for (const entry of normalizedItems) {
    const product = productMap.get(entry.product.toString());
    if (!product || !product.isActive) {
      throw new ApiError(400, 'One or more products in your order are no longer available');
    }
    const unitPrice = product.effectivePrice;
    const lineSubtotal = Number((unitPrice * entry.quantity).toFixed(2));
    subtotal += lineSubtotal;

    orderItems.push({
      product: product._id,
      name: product.name,
      sku: product.sku,
      image: product.images?.[0]?.url || '',
      price: unitPrice,
      quantity: entry.quantity,
      subtotal: lineSubtotal,
    });
  }

  subtotal = Number(subtotal.toFixed(2));
  const shippingFee = subtotal >= 100 ? 0 : 10;
  const taxAmount = 0;
  const totalAmount = Number((subtotal + shippingFee + taxAmount).toFixed(2));

  // Atomically deduct stock (rolls back automatically if any item lacks stock)
  const { deducted, lowStockProducts } = await deductStockForOrderItems(normalizedItems, req.user);

  let order;
  try {
    order = await Order.create({
      orderNumber: generateOrderNumber(),
      user: req.user._id,
      customerSnapshot: {
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone || shippingAddress.phone || '',
      },
      items: orderItems,
      shippingAddress: {
        fullName: shippingAddress.fullName,
        phone: shippingAddress.phone,
        street: shippingAddress.street,
        city: shippingAddress.city,
        state: shippingAddress.state || '',
        postalCode: shippingAddress.postalCode,
        country: shippingAddress.country || 'Pakistan',
      },
      subtotal,
      shippingFee,
      taxAmount,
      totalAmount,
      paymentMethod,
      paymentStatus: paymentMethod === 'ONLINE_DEMO' ? 'Paid' : 'Pending',
      orderStatus: 'Pending',
      notes,
      statusHistory: [
        {
          status: 'Pending',
          note: 'Order placed by customer',
          updatedBy: req.user._id,
          updatedByName: req.user.name,
        },
      ],
    });
  } catch (err) {
    // Roll back stock if Order creation itself fails
    await restoreStockForOrder(
      { _id: null, orderNumber: 'FAILED_ORDER', items: orderItems },
      req.user,
      'Rollback after order creation failure'
    );
    throw err;
  }

  await recordOrderPlacementLogs(deducted, order, req.user, lowStockProducts);
  await Cart.findOneAndUpdate({ user: req.user._id }, { $set: { items: [] } });

  const template = orderConfirmationTemplate({ name: req.user.name, order });
  sendEmail({
    to: req.user.email,
    subject: template.subject,
    html: template.html,
  }).catch(() => {});

  res.status(201).json(new ApiResponse(201, { order }, 'Order placed successfully!'));
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const { status = '', page = 1, limit = 10 } = req.query;

  const filter = { user: req.user._id };
  if (status && ORDER_STATUSES.includes(status)) {
    filter.orderStatus = status;
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 10));

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Order.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        orders,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum) || 1,
        },
      },
      'Orders fetched successfully'
    )
  );
});

export const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  const isOwner = order.user && order.user._id.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    throw new ApiError(403, 'You are not authorized to view this order');
  }

  res.status(200).json(new ApiResponse(200, { order }, 'Order fetched successfully'));
});

export const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  if (!order.user || order.user.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You are not authorized to cancel this order');
  }

  if (order.orderStatus !== 'Pending') {
    throw new ApiError(
      400,
      `Order cannot be cancelled once it is "${order.orderStatus}". Only Pending orders can be cancelled.`
    );
  }

  order.orderStatus = 'Cancelled';
  if (order.paymentStatus === 'Paid') {
    order.paymentStatus = 'Refunded';
  }
  order.statusHistory.push({
    status: 'Cancelled',
    note: req.body?.note || 'Cancelled by customer',
    updatedBy: req.user._id,
    updatedByName: req.user.name,
  });

  await order.save();
  await restoreStockForOrder(order, req.user, 'Order cancelled by customer');

  const template = orderStatusUpdateTemplate({
    name: req.user.name,
    order,
    note: 'Your order has been cancelled and stock has been released.',
  });
  sendEmail({
    to: req.user.email,
    subject: template.subject,
    html: template.html,
  }).catch(() => {});

  res.status(200).json(new ApiResponse(200, { order }, 'Order cancelled successfully'));
});

// ADMIN ORDER ENDPOINTS
export const getAllOrders = asyncHandler(async (req, res) => {
  const { status = '', search = '', page = 1, limit = 15 } = req.query;

  const filter = {};
  if (status && ORDER_STATUSES.includes(status)) {
    filter.orderStatus = status;
  }
  if (search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { orderNumber: regex },
      { 'customerSnapshot.name': regex },
      { 'customerSnapshot.email': regex },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Order.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        orders,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum) || 1,
        },
      },
      'All orders fetched successfully'
    )
  );
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { orderStatus, note = '' } = req.body;
  const order = await Order.findById(req.params.id).populate('user', 'name email');

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  if (order.orderStatus === 'Cancelled') {
    throw new ApiError(400, 'Cancelled orders cannot be transitioned to another status');
  }

  if (order.orderStatus === orderStatus) {
    return res.status(200).json(new ApiResponse(200, { order }, 'Order status unchanged'));
  }

  const previousStatus = order.orderStatus;
  order.orderStatus = orderStatus;

  if (orderStatus === 'Delivered' && order.paymentStatus === 'Pending') {
    order.paymentStatus = 'Paid';
  }
  if (orderStatus === 'Cancelled' && order.paymentStatus === 'Paid') {
    order.paymentStatus = 'Refunded';
  }

  order.statusHistory.push({
    status: orderStatus,
    note: note || `Status updated from ${previousStatus} to ${orderStatus}`,
    updatedBy: req.user._id,
    updatedByName: req.user.name,
  });

  await order.save();

  if (orderStatus === 'Cancelled') {
    await restoreStockForOrder(order, req.user, note || 'Order cancelled by administrator');
  }

  const recipientEmail = order.user?.email || order.customerSnapshot?.email;
  const recipientName = order.user?.name || order.customerSnapshot?.name || 'Customer';

  if (recipientEmail) {
    const template = orderStatusUpdateTemplate({
      name: recipientName,
      order,
      note,
    });
    sendEmail({
      to: recipientEmail,
      subject: template.subject,
      html: template.html,
    }).catch(() => {});
  }

  res.status(200).json(new ApiResponse(200, { order }, `Order status updated to ${orderStatus}`));
});

export const updatePaymentStatus = asyncHandler(async (req, res) => {
  const { paymentStatus } = req.body;
  if (!['Pending', 'Paid', 'Refunded'].includes(paymentStatus)) {
    throw new ApiError(400, 'Invalid payment status');
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  order.paymentStatus = paymentStatus;
  await order.save();

  res.status(200).json(new ApiResponse(200, { order }, 'Payment status updated'));
});
