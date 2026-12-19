import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { orderApi } from '../../api/orderApi';
import { extractErrorMessage } from '../../api/axiosInstance';
import { formatCurrency } from '../../utils/formatters';

export default function CheckoutPage() {
  const { cart, fetchCart, clearCartState } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [shippingAddress, setShippingAddress] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'Pakistan',
  });
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const defaultAddr =
      user?.addresses?.find((a) => a.isDefault) || user?.addresses?.[0];
    if (defaultAddr) {
      setShippingAddress({
        fullName: defaultAddr.fullName || user.name || '',
        phone: defaultAddr.phone || user.phone || '',
        street: defaultAddr.street || '',
        city: defaultAddr.city || '',
        state: defaultAddr.state || '',
        postalCode: defaultAddr.postalCode || '',
        country: defaultAddr.country || 'Pakistan',
      });
    }
  }, [user]);

  const applySavedAddress = (addr) => {
    setShippingAddress({
      fullName: addr.fullName,
      phone: addr.phone,
      street: addr.street,
      city: addr.city,
      state: addr.state || '',
      postalCode: addr.postalCode,
      country: addr.country || 'Pakistan',
    });
  };

  const shippingFee = cart.subtotal >= 100 || cart.subtotal === 0 ? 0 : 10;
  const totalAmount = Number((cart.subtotal + shippingFee).toFixed(2));

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cart.items.length === 0) {
      toast.error('Your cart is empty');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await orderApi.placeOrder({
        shippingAddress,
        paymentMethod,
        notes,
      });
      toast.success('Order placed successfully!');
      clearCartState();
      await fetchCart();
      navigate(`/customer/orders/${data.data.order._id}`);
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to place order'));
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="card p-8">
          <h1 className="text-xl font-bold text-slate-900">Your cart is empty</h1>
          <p className="mt-2 text-sm text-slate-500">
            Add products to your cart before checking out.
          </p>
          <Link to="/products" className="btn-primary mt-6">
            Browse Catalog
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-slate-900">Checkout</h1>
      <p className="mt-1 text-sm text-slate-500">
        Enter shipping details and confirm your order
      </p>

      <form onSubmit={handlePlaceOrder} className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {user?.addresses?.length > 0 && (
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-slate-900">Saved Addresses</h2>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {user.addresses.map((addr) => (
                  <button
                    key={addr._id}
                    type="button"
                    onClick={() => applySavedAddress(addr)}
                    className="rounded-lg border border-slate-200 p-3 text-left text-xs transition hover:border-blue-500 hover:bg-blue-50/40"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>{addr.label || 'Address'}</span>
                      {addr.isDefault && (
                        <span className="text-blue-600">Default</span>
                      )}
                    </div>
                    <p className="mt-1 text-slate-600">{addr.fullName}</p>
                    <p className="text-slate-500">
                      {addr.street}, {addr.city}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="card p-6">
            <h2 className="text-lg font-bold text-slate-900">Shipping Information</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Recipient Full Name
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress.fullName}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, fullName: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Contact Phone
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress.phone}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, phone: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress.street}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, street: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">City</label>
                <input
                  type="text"
                  required
                  value={shippingAddress.city}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, city: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  State / Province
                </label>
                <input
                  type="text"
                  value={shippingAddress.state}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, state: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Postal Code
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress.postalCode}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, postalCode: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Country</label>
                <input
                  type="text"
                  required
                  value={shippingAddress.country}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, country: e.target.value })
                  }
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-bold text-slate-900">Payment Method</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  id: 'COD',
                  title: 'Cash on Delivery',
                  desc: 'Pay in cash when your order arrives',
                },
                {
                  id: 'ONLINE_DEMO',
                  title: 'Online Payment (Instant Demo)',
                  desc: 'Simulated instant card settlement',
                },
              ].map((method) => (
                <label
                  key={method.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition ${
                    paymentMethod === method.id
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={method.id}
                    checked={paymentMethod === method.id}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{method.title}</p>
                    <p className="text-xs text-slate-500">{method.desc}</p>
                  </div>
                </label>
              ))}
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Order Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any delivery instructions..."
                className="input-field"
              />
            </div>
          </div>
        </div>

        {/* Summary */}
        <div>
          <div className="card sticky top-24 p-6">
            <h2 className="text-lg font-bold text-slate-900">Order Review</h2>
            <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <div key={item.product._id} className="flex justify-between text-sm">
                  <div className="pr-3">
                    <p className="font-medium text-slate-800">{item.product.name}</p>
                    <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span>{shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatCurrency(totalAmount)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary mt-6 w-full py-3"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Placing Order...' : 'Confirm & Place Order'}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Live inventory is verified atomically on submission
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
