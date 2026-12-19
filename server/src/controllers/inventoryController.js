import { Product } from '../models/Product.js';
import { InventoryLog } from '../models/InventoryLog.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { adjustProductStock } from '../services/inventoryService.js';

export const getInventoryOverview = asyncHandler(async (req, res) => {
  const { status = 'all', search = '', page = 1, limit = 20 } = req.query;

  const filter = {};
  if (search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { sku: regex }];
  }

  if (status === 'out_of_stock') {
    filter.stock = { $lte: 0 };
  } else if (status === 'low_stock') {
    filter.$expr = {
      $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$lowStockThreshold'] }],
    };
  } else if (status === 'in_stock') {
    filter.$expr = { $gt: ['$stock', '$lowStockThreshold'] };
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

  const [products, total, totalProducts, outOfStockCount, lowStockCount] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name')
      .sort({ stock: 1, name: 1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Product.countDocuments(filter),
    Product.countDocuments(),
    Product.countDocuments({ stock: { $lte: 0 } }),
    Product.countDocuments({
      $expr: {
        $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$lowStockThreshold'] }],
      },
    }),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        products,
        summary: {
          totalProducts,
          outOfStockCount,
          lowStockCount,
          healthyCount: Math.max(0, totalProducts - outOfStockCount - lowStockCount),
        },
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum) || 1,
        },
      },
      'Inventory overview fetched successfully'
    )
  );
});

export const getLowStockProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({
    $expr: { $lte: ['$stock', '$lowStockThreshold'] },
  })
    .populate('category', 'name')
    .sort({ stock: 1 });

  res.status(200).json(new ApiResponse(200, { products }, 'Low-stock products fetched'));
});

export const adjustStock = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { quantityChange, changeType, note } = req.body;

  const resolvedType =
    changeType || (Number(quantityChange) > 0 ? 'RESTOCK' : 'MANUAL_ADJUSTMENT');

  const result = await adjustProductStock({
    productId,
    quantityChange: Number(quantityChange),
    changeType: resolvedType,
    user: req.user,
    note: note || (Number(quantityChange) > 0 ? 'Manual restock' : 'Manual stock adjustment'),
  });

  res.status(200).json(new ApiResponse(200, result, 'Stock adjusted successfully'));
});

export const getInventoryLogs = asyncHandler(async (req, res) => {
  const { productId = '', changeType = '', page = 1, limit = 25 } = req.query;

  const filter = {};
  if (productId) filter.product = productId;
  if (changeType) filter.changeType = changeType;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

  const [logs, total] = await Promise.all([
    InventoryLog.find(filter)
      .populate('product', 'name sku')
      .populate('referenceOrder', 'orderNumber')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    InventoryLog.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        logs,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum) || 1,
        },
      },
      'Inventory logs fetched successfully'
    )
  );
});
