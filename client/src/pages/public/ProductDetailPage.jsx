import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShoppingCart, Tag, Layers } from 'lucide-react';
import { productApi } from '../../api/productApi';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/formatters';
import StockBadge from '../../components/products/StockBadge';
import Loader from '../../components/common/Loader';
import SafeImage from '../../components/common/SafeImage';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { addItem } = useCart();
  const { isAdmin } = useAuth();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState(0);

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      setError('');
      setActiveImage(0);
      try {
        const { data } = await productApi.getProductById(id);
        setProduct(data.data.product);
      } catch {
        setError('Product not found or unavailable.');
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  if (loading) return <Loader text="Loading product details..." />;

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-lg font-semibold text-slate-800">{error || 'Product not found'}</p>
        <Link to="/products" className="btn-primary mt-4">
          Back to Catalog
        </Link>
      </div>
    );
  }

  const gallery = (product.images || []).filter((img) => img?.url);
  const imageUrl = gallery[Math.min(activeImage, Math.max(gallery.length - 1, 0))]?.url;
  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    product.discountPrice < product.price;
  const displayPrice = hasDiscount ? product.discountPrice : product.price;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/products"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Catalog
      </Link>

      <div className="card mt-6 grid grid-cols-1 gap-8 p-6 lg:grid-cols-2 lg:p-8">
        <div>
          <div className="overflow-hidden rounded-xl bg-slate-100">
            <SafeImage
              src={imageUrl}
              alt={product.name}
              loading="eager"
              className="h-full max-h-[460px] w-full object-cover"
            />
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {gallery.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`h-16 w-16 overflow-hidden rounded-lg border-2 bg-slate-100 ${
                    idx === activeImage ? 'border-blue-600' : 'border-transparent hover:border-slate-300'
                  }`}
                  aria-label={`Show image ${idx + 1}`}
                >
                  <SafeImage src={img.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 font-semibold text-blue-700">
              <Tag className="h-3.5 w-3.5" />
              {product.category?.name || 'General'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-slate-700">
              SKU: {product.sku}
            </span>
            {product.brand && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-slate-700">
                <Layers className="h-3.5 w-3.5" />
                {product.brand}
              </span>
            )}
          </div>

          <h1 className="mt-4 text-2xl font-bold text-slate-900 sm:text-3xl">{product.name}</h1>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900">
              {formatCurrency(displayPrice)}
            </span>
            {hasDiscount && (
              <span className="text-base text-slate-400 line-through">
                {formatCurrency(product.price)}
              </span>
            )}
            <span className="text-xs text-slate-500">/ {product.unit || 'pcs'}</span>
          </div>

          <div className="mt-4">
            <StockBadge stock={product.stock} lowStockThreshold={product.lowStockThreshold} />
          </div>

          <p className="mt-6 leading-relaxed text-slate-600">{product.description}</p>

          {!isAdmin && (
            <div className="mt-8 border-t border-slate-200 pt-6">
              {product.stock > 0 ? (
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center rounded-lg border border-slate-300 bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2.5 text-slate-600 hover:bg-slate-50"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-12 text-center text-sm font-semibold">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                      className="p-2.5 text-slate-600 hover:bg-slate-50"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => addItem(product, quantity)}
                    className="btn-primary flex-1 py-3 text-base sm:flex-none sm:px-8"
                  >
                    <ShoppingCart className="h-5 w-5" />
                    Add to Cart
                  </button>
                </div>
              ) : (
                <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  This item is currently out of stock. Check back soon.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
