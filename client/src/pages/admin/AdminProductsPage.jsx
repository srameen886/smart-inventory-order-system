import { useEffect, useState, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Search, X, Upload, Link as LinkIcon, ImageOff, Star } from 'lucide-react';
import { productApi } from '../../api/productApi';
import { extractErrorMessage } from '../../api/axiosInstance';
import { formatCurrency } from '../../utils/formatters';
import StockBadge from '../../components/products/StockBadge';
import Pagination from '../../components/common/Pagination';
import ConfirmModal from '../../components/common/ConfirmModal';
import Loader from '../../components/common/Loader';
import SafeImage from '../../components/common/SafeImage';

const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const VALID_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

const INITIAL_FORM = {
  name: '',
  sku: '',
  description: '',
  category: '',
  brand: '',
  price: '',
  discountPrice: '',
  unit: 'pcs',
  stock: 0,
  lowStockThreshold: 10,
  isActive: true,
};

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [imageMode, setImageMode] = useState('upload'); // 'upload' | 'url'
  const [existingImages, setExistingImages] = useState([]); // already hosted: [{ url, publicId }]
  const [newImages, setNewImages] = useState([]); // queued uploads: [{ id, file, preview }]
  const [urlInput, setUrlInput] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);
  const newImagesRef = useRef([]);
  newImagesRef.current = newImages;

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        productApi.getProducts({
          page,
          limit: 12,
          includeInactive: 'true',
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(categoryFilter ? { category: categoryFilter } : {}),
        }),
        productApi.getCategories({ includeInactive: 'true' }),
      ]);
      setProducts(prodRes.data.data.products || []);
      setPagination(prodRes.data.data.pagination || { page: 1, pages: 1, total: 0 });
      setCategories(catRes.data.data.categories || []);
    } catch {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Release blob preview URLs when the page unmounts
  useEffect(() => {
    return () => {
      newImagesRef.current.forEach((img) => URL.revokeObjectURL(img.preview));
    };
  }, []);

  const resetImageState = (images = []) => {
    newImagesRef.current.forEach((img) => URL.revokeObjectURL(img.preview));
    setNewImages([]);
    setExistingImages(images);
    setUrlInput('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const closeModal = () => {
    newImagesRef.current.forEach((img) => URL.revokeObjectURL(img.preview));
    setNewImages([]);
    setModalOpen(false);
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm({
      ...INITIAL_FORM,
      category: categories[0]?._id || '',
    });
    setImageMode('upload');
    resetImageState([]);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    const hostedImages = (product.images || [])
      .filter((img) => img?.url)
      .map((img) => ({ url: img.url, publicId: img.publicId || '' }));
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      description: product.description,
      category: product.category?._id || product.category || '',
      brand: product.brand || '',
      price: product.price,
      discountPrice: product.discountPrice ?? '',
      unit: product.unit || 'pcs',
      stock: product.stock,
      lowStockThreshold: product.lowStockThreshold ?? 10,
      isActive: product.isActive,
    });
    setImageMode('upload');
    resetImageState(hostedImages);
    setModalOpen(true);
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (files.length === 0) return;

    const room = MAX_IMAGES - existingImages.length - newImages.length;
    if (room <= 0) {
      toast.error(`A product can have at most ${MAX_IMAGES} images`);
      return;
    }

    const accepted = [];
    for (const file of files) {
      if (!VALID_IMAGE_TYPES.includes(file.type)) {
        toast.error(`${file.name}: please select a JPEG, PNG, WebP, or GIF image`);
      } else if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`${file.name}: image size must be 5 MB or less`);
      } else {
        accepted.push(file);
      }
    }
    if (accepted.length > room) {
      toast.error(`Only ${room} more image(s) allowed — extra files were skipped`);
    }

    setNewImages((prev) => [
      ...prev,
      ...accepted.slice(0, room).map((file) => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        preview: URL.createObjectURL(file),
      })),
    ]);
  };

  const handleAddImageUrl = () => {
    const value = urlInput.trim();
    if (!value) return;
    if (!/^https?:\/\//i.test(value)) {
      toast.error('Image URL must start with http:// or https://');
      return;
    }
    if (existingImages.length + newImages.length >= MAX_IMAGES) {
      toast.error(`A product can have at most ${MAX_IMAGES} images`);
      return;
    }
    if (existingImages.some((img) => img.url === value)) {
      toast.error('This image is already added');
      return;
    }
    setExistingImages((prev) => [...prev, { url: value, publicId: '' }]);
    setUrlInput('');
  };

  const removeExistingImage = (index) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  };

  const makeMainImage = (index) => {
    setExistingImages((prev) => [prev[index], ...prev.filter((_, i) => i !== index)]);
  };

  const removeNewImage = (id) => {
    setNewImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((img) => img.id !== id);
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', form.name);
      if (form.sku.trim()) formData.append('sku', form.sku.trim().toUpperCase());
      formData.append('description', form.description);
      formData.append('category', form.category);
      formData.append('brand', form.brand || '');
      formData.append('price', String(Number(form.price)));
      if (form.discountPrice !== '' && form.discountPrice !== null) {
        formData.append('discountPrice', String(Number(form.discountPrice)));
      } else {
        formData.append('discountPrice', '');
      }
      formData.append('unit', form.unit || 'pcs');
      formData.append('stock', String(Number(form.stock)));
      formData.append('lowStockThreshold', String(Number(form.lowStockThreshold)));
      formData.append('isActive', String(Boolean(form.isActive)));

      // Hosted images to keep (in order) + newly selected files to upload to Cloudinary
      formData.append(
        'existingImages',
        JSON.stringify(existingImages.map(({ url, publicId }) => ({ url, publicId: publicId || '' })))
      );
      newImages.forEach(({ file }) => formData.append('images', file));

      if (editingProduct) {
        await productApi.updateProduct(editingProduct._id, formData);
        toast.success('Product updated successfully');
      } else {
        await productApi.createProduct(formData);
        toast.success('Product created successfully');
      }
      closeModal();
      loadData();
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to save product'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productApi.deleteProduct(deleteTarget._id);
      toast.success('Product deleted successfully');
      setDeleteTarget(null);
      loadData();
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to delete product'));
    } finally {
      setDeleting(false);
    }
  };

  const totalImages = existingImages.length + newImages.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Products Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, edit, delete products, upload images, and manage pricing &amp; stock quantities
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search products by name, SKU, or brand..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="input-field sm:w-56"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <Loader text="Loading products..." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Product</th>
                  <th className="px-6 py-3">SKU</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3">Price</th>
                  <th className="px-6 py-3">Stock</th>
                  <th className="px-6 py-3">Visibility</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                      No products found.
                    </td>
                  </tr>
                ) : (
                  products.map((prod) => (
                    <tr key={prod._id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <SafeImage
                            src={prod.images?.[0]?.url}
                            alt={prod.name}
                            className="h-10 w-10 rounded-lg bg-slate-100 object-cover"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">{prod.name}</p>
                            {prod.brand && <p className="text-xs text-slate-500">{prod.brand}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-600">{prod.sku}</td>
                      <td className="px-6 py-3.5 text-slate-600">{prod.category?.name || '—'}</td>
                      <td className="px-6 py-3.5 font-semibold text-slate-900">
                        {formatCurrency(prod.effectivePrice)}
                        {prod.discountPrice && prod.discountPrice < prod.price && (
                          <span className="ml-1.5 text-xs font-normal text-slate-400 line-through">
                            {formatCurrency(prod.price)}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <StockBadge stock={prod.stock} lowStockThreshold={prod.lowStockThreshold} />
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            prod.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {prod.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(prod)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                            title="Edit product"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(prod)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="Delete product"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-6 pb-4">
            <Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Product Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700">Product Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  SKU <span className="text-xs font-normal text-slate-400">(Auto if blank)</span>
                </label>
                <input
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                  placeholder="ELEC-101"
                  className="input-field font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
                <select
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-field"
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Brand</label>
                <input
                  type="text"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Unit</label>
                <input
                  type="text"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  placeholder="pcs / box / kg"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Price ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Discount Price ($) (Optional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.discountPrice}
                  onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Low Stock Alert Threshold
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={form.lowStockThreshold}
                  onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                  className="input-field"
                />
              </div>

              {/* Product Images (Multer + Cloudinary, up to MAX_IMAGES) with URL fallback */}
              <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-medium text-slate-700">
                    Product Images{' '}
                    <span className="text-xs font-normal text-slate-400">
                      ({totalImages}/{MAX_IMAGES})
                    </span>
                  </label>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setImageMode('upload')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                        imageMode === 'upload'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload Files
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageMode('url')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                        imageMode === 'url'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <LinkIcon className="h-3.5 w-3.5" />
                      Image URL
                    </button>
                  </div>
                </div>

                {imageMode === 'upload' ? (
                  <div className="mt-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                      onChange={handleFileSelect}
                      className="hidden"
                      id="product-image-file-input"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <label
                        htmlFor="product-image-file-input"
                        className={`btn-secondary cursor-pointer ${
                          totalImages >= MAX_IMAGES ? 'pointer-events-none opacity-50' : ''
                        }`}
                      >
                        <Upload className="h-4 w-4" />
                        {totalImages > 0 ? 'Add More Images' : 'Choose Image Files'}
                      </label>
                      <span className="text-xs text-slate-500">
                        JPEG, PNG, WebP or GIF up to 5 MB each (stored via Cloudinary)
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddImageUrl();
                        }
                      }}
                      placeholder="https://images.unsplash.com/..."
                      className="input-field bg-white"
                    />
                    <button type="button" onClick={handleAddImageUrl} className="btn-secondary shrink-0">
                      Add
                    </button>
                  </div>
                )}

                {totalImages > 0 ? (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {existingImages.map((img, idx) => (
                      <div
                        key={`${img.url}-${idx}`}
                        className="rounded-lg border border-slate-200 bg-white p-2"
                      >
                        <div className="relative">
                          <SafeImage
                            src={img.url}
                            alt={`Product image ${idx + 1}`}
                            className="h-24 w-full rounded-md bg-slate-100 object-cover"
                          />
                          {idx === 0 && (
                            <span className="absolute left-1 top-1 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Main
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-1">
                          {idx !== 0 ? (
                            <button
                              type="button"
                              onClick={() => makeMainImage(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                            >
                              <Star className="h-3 w-3" />
                              Set main
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {img.publicId ? 'Cloudinary' : 'URL'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeExistingImage(idx)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                          >
                            <ImageOff className="h-3 w-3" />
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}

                    {newImages.map((img) => (
                      <div
                        key={img.id}
                        className="rounded-lg border border-dashed border-blue-300 bg-white p-2"
                      >
                        <img
                          src={img.preview}
                          alt={img.file.name}
                          className="h-24 w-full rounded-md bg-slate-100 object-cover"
                        />
                        <p className="mt-2 truncate text-[11px] text-slate-500" title={img.file.name}>
                          New • {img.file.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeNewImage(img.id)}
                          className="mt-1 inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                        >
                          <ImageOff className="h-3 w-3" />
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-400">No images selected.</p>
                )}
                {editingProduct && (
                  <p className="mt-2 text-[11px] text-slate-400">
                    Removed or replaced Cloudinary images are deleted when you save.
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-field"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                Product is active and visible in storefront
              </label>

              <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving
                    ? newImages.length > 0
                      ? 'Uploading...'
                      : 'Saving...'
                    : editingProduct
                      ? 'Update Product'
                      : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to permanently delete "${deleteTarget?.name}" (${deleteTarget?.sku})?`}
        confirmLabel="Delete Product"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
