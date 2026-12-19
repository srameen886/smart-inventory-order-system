import api from './axiosInstance';

export const adminApi = {
  getDashboard: () => api.get('/admin/dashboard'),

  getUsers: (params) => api.get('/admin/users', { params }),
  getUserById: (id) => api.get(`/admin/users/${id}`),
  updateUserStatus: (id, isActive) => api.patch(`/admin/users/${id}/status`, { isActive }),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),

  getAllOrders: (params) => api.get('/admin/orders', { params }),
  updateOrderStatus: (id, payload) => api.patch(`/admin/orders/${id}/status`, payload),
  updatePaymentStatus: (id, paymentStatus) =>
    api.patch(`/admin/orders/${id}/payment`, { paymentStatus }),

  getInventoryOverview: (params) => api.get('/inventory/overview', { params }),
  getLowStockProducts: () => api.get('/inventory/low-stock'),
  getInventoryLogs: (params) => api.get('/inventory/logs', { params }),
  adjustStock: (productId, payload) => api.patch(`/inventory/${productId}/adjust`, payload),
};
