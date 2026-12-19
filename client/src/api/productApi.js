import api from './axiosInstance';

const buildConfig = (payload) =>
  payload instanceof FormData
    ? { headers: { 'Content-Type': 'multipart/form-data' } }
    : undefined;

export const productApi = {
  getProducts: (params) => api.get('/products', { params }),
  getProductById: (id) => api.get(`/products/${id}`),
  createProduct: (payload) => api.post('/products', payload, buildConfig(payload)),
  updateProduct: (id, payload) => api.put(`/products/${id}`, payload, buildConfig(payload)),
  deleteProduct: (id) => api.delete(`/products/${id}`),

  uploadImage: (file) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post('/products/upload-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deleteImage: (publicId) => api.post('/products/delete-image', { publicId }),

  getCategories: (params) => api.get('/categories', { params }),
  createCategory: (payload) => api.post('/categories', payload),
  updateCategory: (id, payload) => api.put(`/categories/${id}`, payload),
  deleteCategory: (id) => api.delete(`/categories/${id}`),
};
