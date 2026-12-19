import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { Cart } from '../models/Cart.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [
    totalRegisteredUsers,
    totalCustomers,
    availableProducts,
    totalProducts,
    outOfStockProducts,
    lowStockProducts,
    totalOrders,
    pendingOrders,
    processingOrders,
    shippedOrders,
    completedOrders,
    cancelledOrders,
    revenueStats,
    dailySales,
    recentOrders,
    lowStockList,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments({ isActive: true, stock: { $gt: 0 } }),
    Product.countDocuments(),
    Product.countDocuments({ stock: { $lte: 0 } }),
    Product.countDocuments({
      $expr: {
        $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$lowStockThreshold'] }],
      },
    }),
    Order.countDocuments(),
    Order.countDocuments({ orderStatus: 'Pending' }),
    Order.countDocuments({ orderStatus: 'Processing' }),
    Order.countDocuments({ orderStatus: 'Shipped' }),
    Order.countDocuments({ orderStatus: 'Delivered' }),
    Order.countDocuments({ orderStatus: 'Cancelled' }),
    Order.aggregate([
      {
        $group: {
          _id: null,
          totalRevenue: {
            $sum: {
              $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, '$totalAmount', 0],
            },
          },
          completedRevenue: {
            $sum: {
              $cond: [{ $eq: ['$orderStatus', 'Delivered'] }, '$totalAmount', 0],
            },
          },
          nonCancelledCount: {
            $sum: {
              $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, 1, 0],
            },
          },
        },
      },
    ]),
    Order.aggregate([
      {
        $match: {
          orderStatus: { $ne: 'Cancelled' },
          createdAt: { $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          sales: { $sum: '$totalAmount' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.find()
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(6),
    Product.find({
      $expr: { $lte: ['$stock', '$lowStockThreshold'] },
    })
      .populate('category', 'name')
      .sort({ stock: 1 })
      .limit(6),
  ]);

  const salesSummary = revenueStats[0] || {
    totalRevenue: 0,
    completedRevenue: 0,
    nonCancelledCount: 0,
  };

  const averageOrderValue =
    salesSummary.nonCancelledCount > 0
      ? Number((salesSummary.totalRevenue / salesSummary.nonCancelledCount).toFixed(2))
      : 0;

  res.status(200).json(
    new ApiResponse(
      200,
      {
        kpis: {
          totalRegisteredUsers,
          totalCustomers,
          availableProducts,
          totalProducts,
          outOfStockProducts,
          lowStockProducts,
          totalOrders,
          pendingOrders,
          processingOrders,
          shippedOrders,
          completedOrders,
          cancelledOrders,
        },
        sales: {
          totalRevenue: Number(salesSummary.totalRevenue.toFixed(2)),
          completedRevenue: Number(salesSummary.completedRevenue.toFixed(2)),
          averageOrderValue,
          dailySales: dailySales.map((d) => ({
            date: d._id,
            sales: Number(d.sales.toFixed(2)),
            orders: d.orders,
          })),
        },
        recentOrders,
        lowStockList,
      },
      'Dashboard statistics fetched successfully'
    )
  );
});

export const getAllUsers = asyncHandler(async (req, res) => {
  const { search = '', role = '', status = '', page = 1, limit = 15 } = req.query;

  const filter = {};
  if (search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }
  if (role) filter.role = role;
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    User.countDocuments(filter),
  ]);

  const userIds = users.map((u) => u._id);
  const orderAgg = await Order.aggregate([
    { $match: { user: { $in: userIds } } },
    {
      $group: {
        _id: '$user',
        orderCount: { $sum: 1 },
        totalSpent: {
          $sum: {
            $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, '$totalAmount', 0],
          },
        },
      },
    },
  ]);

  const orderMap = new Map(orderAgg.map((o) => [o._id.toString(), o]));
  const enrichedUsers = users.map((u) => {
    const stats = orderMap.get(u._id.toString()) || { orderCount: 0, totalSpent: 0 };
    return {
      ...u,
      orderCount: stats.orderCount,
      totalSpent: Number(stats.totalSpent.toFixed(2)),
    };
  });

  res.status(200).json(
    new ApiResponse(
      200,
      {
        users: enrichedUsers,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum) || 1,
        },
      },
      'Users fetched successfully'
    )
  );
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).lean();
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const orders = await Order.find({ user: user._id }).sort({ createdAt: -1 });

  const stats = orders.reduce(
    (acc, order) => {
      acc.totalOrders += 1;
      if (order.orderStatus === 'Pending') acc.pendingOrders += 1;
      if (order.orderStatus === 'Delivered') acc.completedOrders += 1;
      if (order.orderStatus === 'Cancelled') acc.cancelledOrders += 1;
      if (order.orderStatus !== 'Cancelled') {
        acc.totalSpent += order.totalAmount;
      }
      return acc;
    },
    {
      totalOrders: 0,
      pendingOrders: 0,
      completedOrders: 0,
      cancelledOrders: 0,
      totalSpent: 0,
    }
  );

  stats.totalSpent = Number(stats.totalSpent.toFixed(2));

  res.status(200).json(
    new ApiResponse(
      200,
      {
        user,
        stats,
        orders,
      },
      'Customer details fetched successfully'
    )
  );
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (user._id.toString() === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot deactivate your own admin account');
  }

  user.isActive = Boolean(isActive);
  await user.save();

  res.status(200).json(
    new ApiResponse(
      200,
      { user },
      `User account ${user.isActive ? 'activated' : 'deactivated'} successfully`
    )
  );
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (user._id.toString() === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot delete your own logged-in admin account');
  }

  if (user.role === 'admin') {
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount <= 1) {
      throw new ApiError(400, 'Cannot delete the last remaining admin account');
    }
  }

  // Delete user's shopping cart
  await Cart.deleteOne({ user: user._id });

  // Detach user reference from historical orders while keeping customerSnapshot intact
  await Order.updateMany({ user: user._id }, { $set: { user: null } });

  await user.deleteOne();

  res.status(200).json(new ApiResponse(200, null, 'User deleted permanently'));
});
