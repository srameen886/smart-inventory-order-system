import api from './axiosInstance';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  verifyEmail: (token) => api.post('/auth/verify-email', { token }),
  resendVerification: (email) => api.post('/auth/resend-verification', { email }),
  login: (payload) => api.post('/auth/login', payload),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (payload) => api.post('/auth/reset-password', payload),
  getMe: () => api.get('/auth/me'),
  getProfile: () => api.get('/users/profile'),
  updateProfile: (payload) => api.put('/users/profile', payload),
  changePassword: (payload) => api.put('/users/change-password', payload),
  addAddress: (payload) => api.post('/users/addresses', payload),
  updateAddress: (id, payload) => api.put(`/users/addresses/${id}`, payload),
  deleteAddress: (id) => api.delete(`/users/addresses/${id}`),
};
