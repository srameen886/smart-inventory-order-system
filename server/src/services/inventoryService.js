import { Product } from '../models/Product.js';
import { InventoryLog } from '../models/InventoryLog.js';
import { ApiError } from '../utils/ApiError.js';
import { sendEmail } from './emailService.js';
import { lowStockAlertTemplate } from './emailTemplates.js';

const notifyLowStockIfNeeded = async (products) => {
  const adminEmail = process.env.ADMIN_ALERT_EMAIL;
  if (!adminEmail || !products || products.length === 0) return;

  const lowProducts = products.filter((p) => p.stock <= p.lowStockThreshold);
  if (lowProducts.length === 0) return;

  const template = lowStockAlertTemplate({ products: lowProducts });
  await sendEmail({
    to: adminEmail,
    subject: template.subject,
    html: template.html,
  });
};

export const adjustProductStock = async ({
  productId,
  quantityChange,
  changeType,
  user = null,
  referenceOrder = null,
  note = '',
}) => {
  const delta = Number(quantityChange);
  if (!Number.isInteger(delta) || delta === 0) {
    throw new ApiError(400, 'Quantity change must be a non-zero integer');
  }

  const filter =
    delta < 0
      ? { _id: productId, stock: { $gte: Math.abs(delta) } }
      : { _id: productId };

  const existing = await Product.findById(productId);
  if (!existing) {
    throw new ApiError(404, 'Product not found');
  }

  if (delta < 0 && existing.stock < Math.abs(delta)) {
    throw new ApiError(
      400,
      `Insufficient stock for "${existing.name}". Available: ${existing.stock}`
    );
  }

  const updated = await Product.findOneAndUpdate(
    filter,
    { $inc: { stock: delta } },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(400, `Insufficient stock for "${existing.name}"`);
  }

  const previousStock = updated.stock - delta;

  const log = await InventoryLog.create({
    product: updated._id,
    productSnapshot: {
      name: updated.name,
      sku: updated.sku,
    },
    changeType,
    quantityChange: delta,
    previousStock,
    newStock: updated.stock,
    referenceOrder: referenceOrder || null,
    performedBy: user?._id || null,
    performedByName: user?.name || 'System',
    note: note || '',
  });

  if (delta < 0 && updated.stock <= updated.lowStockThreshold) {
    notifyLowStockIfNeeded([updated]).catch(() => {});
  }

  return { product: updated, log };
};

export const deductStockForOrderItems = async (items, user) => {
  const deducted = [];
  const lowStockProducts = [];

  try {
    for (const item of items) {
      const updated = await Product.findOneAndUpdate(
        {
          _id: item.product,
          isActive: true,
          stock: { $gte: item.quantity },
        },
        { $inc: { stock: -item.quantity } },
        { new: true }
      );

      if (!updated) {
        const current = await Product.findById(item.product);
        const reason = !current
          ? 'Product no longer exists'
          : !current.isActive
            ? `"${current.name}" is currently unavailable`
            : `Insufficient stock for "${current.name}". Available: ${current.stock}, Requested: ${item.quantity}`;
        throw new ApiError(400, reason);
      }

      deducted.push({
        product: updated,
        quantity: item.quantity,
        previousStock: updated.stock + item.quantity,
        newStock: updated.stock,
      });

      if (updated.stock <= updated.lowStockThreshold) {
        lowStockProducts.push(updated);
      }
    }

    return { deducted, lowStockProducts };
  } catch (error) {
    // Compensating rollback so partial deductions never persist
    for (const entry of deducted) {
      await Product.findByIdAndUpdate(entry.product._id, {
        $inc: { stock: entry.quantity },
      });
    }
    throw error;
  }
};

export const recordOrderPlacementLogs = async (deducted, order, user, lowStockProducts = []) => {
  if (deducted.length > 0) {
    const logs = deducted.map((entry) => ({
      product: entry.product._id,
      productSnapshot: {
        name: entry.product.name,
        sku: entry.product.sku,
      },
      changeType: 'ORDER_PLACED',
      quantityChange: -entry.quantity,
      previousStock: entry.previousStock,
      newStock: entry.newStock,
      referenceOrder: order._id,
      performedBy: user?._id || null,
      performedByName: user?.name || 'Customer',
      note: `Order ${order.orderNumber} placed`,
    }));

    await InventoryLog.insertMany(logs);
  }

  if (lowStockProducts.length > 0) {
    notifyLowStockIfNeeded(lowStockProducts).catch(() => {});
  }
};

export const restoreStockForOrder = async (order, user, note = 'Order cancelled') => {
  for (const item of order.items) {
    const updated = await Product.findByIdAndUpdate(
      item.product,
      { $inc: { stock: item.quantity } },
      { new: true }
    );

    if (updated) {
      await InventoryLog.create({
        product: updated._id,
        productSnapshot: {
          name: updated.name,
          sku: updated.sku,
        },
        changeType: 'ORDER_CANCELLED',
        quantityChange: item.quantity,
        previousStock: updated.stock - item.quantity,
        newStock: updated.stock,
        referenceOrder: order._id,
        performedBy: user?._id || null,
        performedByName: user?.name || 'System',
        note: `${note} (${order.orderNumber})`,
      });
    }
  }
};
