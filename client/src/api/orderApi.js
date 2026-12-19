import api from './axiosInstance';

export const orderApi = {
  getCart: () => api.get('/cart'),
  addToCart: (productId, quantity = 1) => api.post('/cart/items', { productId, quantity }),
  updateCartItem: (productId, quantity) => api.put(`/cart/items/${productId}`, { quantity }),
  removeCartItem: (productId) => api.delete(`/cart/items/${productId}`),
  mergeCart: (items) => api.post('/cart/merge', { items }),
  clearCart: () => api.delete('/cart'),

  placeOrder: (payload) => api.post('/orders', payload),
  getMyOrders: (params) => api.get('/orders/my-orders', { params }),
  getOrderById: (id) => api.get(`/orders/${id}`),
  cancelMyOrder: (id, note) => api.patch(`/orders/${id}/cancel`, { note }),
};
