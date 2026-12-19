import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Save } from 'lucide-react';
import { orderApi } from '../../api/orderApi';
import { adminApi } from '../../api/adminApi';
import { extractErrorMessage } from '../../api/axiosInstance';
import {
  ALL_ORDER_STATUSES,
  formatCurrency,
  formatDate,
} from '../../utils/formatters';
import SafeImage from '../../components/common/SafeImage';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/common/StatusBadge';
import Loader from '../../components/common/Loader';

export default function AdminOrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [nextStatus, setNextStatus] = useState('Pending');
  const [note, setNote] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('Pending');
  const [saving, setSaving] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await orderApi.getOrderById(id);
      const ord = data.data.order;
      setOrder(ord);
      setNextStatus(ord.orderStatus);
      setPaymentStatus(ord.paymentStatus);
    } catch {
      toast.error('Order not found');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminApi.updateOrderStatus(order._id, {
        orderStatus: nextStatus,
        note,
      });
      toast.success(`Order status updated to ${nextStatus}`);
      setNote('');
      loadOrder();
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to update status'));
    } finally {
      setSaving(false);
    }
  };

  const handlePaymentChange = async (newPayStatus) => {
    try {
      await adminApi.updatePaymentStatus(order._id, newPayStatus);
      setPaymentStatus(newPayStatus);
      toast.success('Payment status updated');
      loadOrder();
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to update payment status'));
    }
  };

  if (loading) return <Loader text="Loading order details..." />;
  if (!order) return null;

  const customerName = order.user?.name || order.customerSnapshot?.name || 'Deleted User';
  const customerEmail = order.user?.email || order.customerSnapshot?.email || '—';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Orders
        </Link>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h1 className="font-mono text-2xl font-bold text-slate-900">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Placed on {formatDate(order.createdAt, true)} • Customer: <strong>{customerName}</strong> ({customerEmail})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PaymentStatusBadge status={order.paymentStatus} />
          <OrderStatusBadge status={order.orderStatus} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Items */}
        <div className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">Order Items</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 px-6 py-4">
                <div className="flex items-center gap-3.5">
                  <SafeImage
                    src={item.image}
                    alt={item.name}
                    className="h-12 w-12 rounded-lg bg-slate-100 object-cover"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      SKU: {item.sku} • {formatCurrency(item.price)} × {item.quantity}
                    </p>
                  </div>
                </div>
                <p className="font-bold text-slate-900">{formatCurrency(item.subtotal)}</p>
              </div>
            ))}
          </div>
          <div className="space-y-1.5 border-t border-slate-200 bg-slate-50 px-6 py-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Shipping Fee</span>
              <span>{order.shippingFee === 0 ? 'Free' : formatCurrency(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Total</span>
              <span>{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        {/* Status Controls & Shipping */}
        <div className="space-y-6">
          <form onSubmit={handleUpdateStatus} className="card space-y-4 p-6">
            <h2 className="text-base font-bold text-slate-900">Fulfillment &amp; Status</h2>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Order Status</label>
              <select
                value={nextStatus}
                disabled={order.orderStatus === 'Cancelled'}
                onChange={(e) => setNextStatus(e.target.value)}
                className="input-field"
              >
                {ALL_ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Status Note (Sent in Email)
              </label>
              <input
                type="text"
                value={note}
                disabled={order.orderStatus === 'Cancelled'}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Shipped via TCS tracking #1234"
                className="input-field"
              />
            </div>

            <button
              type="submit"
              disabled={saving || order.orderStatus === 'Cancelled'}
              className="btn-primary w-full"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Updating...' : 'Update Order Status'}
            </button>

            <div className="border-t border-slate-200 pt-4">
              <label className="mb-1 block text-xs font-medium text-slate-600">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => handlePaymentChange(e.target.value)}
                className="input-field"
              >
                <option value="Pending">Pending</option>
                <option value="Paid">Paid</option>
                <option value="Refunded">Refunded</option>
              </select>
            </div>
          </form>

          <div className="card p-6 text-sm">
            <h2 className="text-base font-bold text-slate-900">Shipping Address</h2>
            <div className="mt-2 space-y-1 text-slate-600">
              <p className="font-semibold text-slate-900">{order.shippingAddress.fullName}</p>
              <p>{order.shippingAddress.phone}</p>
              <p>{order.shippingAddress.street}</p>
              <p>
                {order.shippingAddress.city} {order.shippingAddress.postalCode},{' '}
                {order.shippingAddress.country}
              </p>
            </div>
          </div>

          <div className="card p-6">
            <h2 className="text-base font-bold text-slate-900">Status History</h2>
            <ul className="mt-3 space-y-2.5 text-xs">
              {order.statusHistory.map((h, i) => (
                <li key={i} className="border-l-2 border-blue-500 pl-3">
                  <p className="font-bold text-slate-900">{h.status}</p>
                  {h.note && <p className="text-slate-600">{h.note}</p>}
                  <p className="text-slate-400">
                    {formatDate(h.updatedAt, true)} • {h.updatedByName}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
