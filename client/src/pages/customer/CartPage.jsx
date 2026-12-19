import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/formatters';
import SafeImage from '../../components/common/SafeImage';
import EmptyState from '../../components/common/EmptyState';

export default function CartPage() {
  const { cart, updateItemQuantity, removeItem } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const shippingFee = cart.subtotal >= 100 || cart.subtotal === 0 ? 0 : 10;
  const total = Number((cart.subtotal + shippingFee).toFixed(2));
  const hasOutOfStock = cart.items.some((item) => item.outOfStock || item.product?.stock <= 0);

  const handleCheckout = () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: '/checkout' } } });
      return;
    }
    navigate('/checkout');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-slate-900">Shopping Cart</h1>
      <p className="mt-1 text-sm text-slate-500">
        Review your items before proceeding to checkout
      </p>

      {cart.items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={ShoppingBag}
            title="Your cart is empty"
            description="Add products from our catalog to start an order."
            action={
              <Link to="/products" className="btn-primary">
                Browse Products
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {cart.items.map((item) => {
              const product = item.product;
              const imgUrl = product.images?.[0]?.url;
              return (
                <div
                  key={product._id}
                  className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <SafeImage
                      src={imgUrl}
                      alt={product.name}
                      className="h-20 w-20 shrink-0 rounded-lg bg-slate-100 object-cover"
                    />
                    <div>
                      <Link
                        to={`/products/${product._id}`}
                        className="font-semibold text-slate-900 hover:text-blue-600"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        SKU: {product.sku} • {formatCurrency(item.unitPrice)} each
                      </p>
                      {item.outOfStock || product.stock <= 0 ? (
                        <p className="mt-1 text-xs font-semibold text-red-600">
                          Out of stock — remove to continue
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-emerald-700">
                          {product.stock} available in stock
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="flex items-center rounded-lg border border-slate-300">
                      <button
                        type="button"
                        onClick={() => updateItemQuantity(product._id, item.quantity - 1)}
                        className="p-2 text-slate-600 hover:bg-slate-50"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= product.stock}
                        onClick={() => updateItemQuantity(product._id, item.quantity + 1)}
                        className="p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="w-24 text-right font-bold text-slate-900">
                      {formatCurrency(item.subtotal)}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(product._id)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Card */}
          <div className="lg:col-span-1">
            <div className="card p-6">
              <h2 className="text-lg font-bold text-slate-900">Order Summary</h2>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal ({cart.totalItems} items)</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(cart.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Shipping Fee</span>
                  <span className="font-medium text-slate-900">
                    {shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}
                  </span>
                </div>
                {cart.subtotal > 0 && cart.subtotal < 100 && (
                  <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
                    Add {formatCurrency(100 - cart.subtotal)} more for free shipping!
                  </p>
                )}
                <div className="border-t border-slate-200 pt-3 flex justify-between text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={hasOutOfStock}
                onClick={handleCheckout}
                className="btn-primary mt-6 w-full py-2.5"
              >
                {isAuthenticated ? 'Proceed to Checkout' : 'Sign In to Checkout'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
