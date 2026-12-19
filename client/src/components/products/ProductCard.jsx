import { Link } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import StockBadge from './StockBadge';
import SafeImage from '../common/SafeImage';

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const { isAdmin } = useAuth();

  const imageUrl = product.images?.[0]?.url;
  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    product.discountPrice < product.price;
  const displayPrice = hasDiscount ? product.discountPrice : product.price;

  return (
    <div className="card group flex flex-col overflow-hidden transition hover:shadow-md">
      <Link to={`/products/${product._id}`} className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        <SafeImage
          src={imageUrl}
          alt={product.name}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        {hasDiscount && (
          <span className="absolute left-3 top-3 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white shadow">
            Sale
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-blue-600">{product.category?.name || 'General'}</span>
          <span className="font-mono">{product.sku}</span>
        </div>

        <Link
          to={`/products/${product._id}`}
          className="mt-1.5 line-clamp-2 text-base font-semibold text-slate-900 hover:text-blue-600"
        >
          {product.name}
        </Link>

        <div className="mt-2">
          <StockBadge stock={product.stock} lowStockThreshold={product.lowStockThreshold} />
        </div>

        <div className="mt-auto flex items-center justify-between pt-4">
          <div>
            <span className="text-lg font-bold text-slate-900">{formatCurrency(displayPrice)}</span>
            {hasDiscount && (
              <span className="ml-2 text-xs text-slate-400 line-through">
                {formatCurrency(product.price)}
              </span>
            )}
          </div>

          {!isAdmin && (
            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => addItem(product, 1)}
              className="btn-primary px-3 py-1.5 text-xs"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {product.stock > 0 ? 'Add' : 'Unavailable'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
