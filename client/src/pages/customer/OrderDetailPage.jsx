import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Printer, XCircle, CheckCircle2 } from 'lucide-react';
import { orderApi } from '../../api/orderApi';
import { extractErrorMessage } from '../../api/axiosInstance';
import {
  ORDER_STATUS_FLOW,
  formatCurrency,
  formatDate,
} from '../../utils/formatters';
import SafeImage from '../../components/common/SafeImage';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/common/StatusBadge';
import Loader from '../../components/common/Loader';
import ConfirmModal from '../../components/common/ConfirmModal';

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await orderApi.getOrderById(id);
      setOrder(data.data.order);
    } catch {
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleCancelOrder = async () => {
    setCancelling(true);
    try {
      await orderApi.cancelMyOrder(order._id, 'Cancelled by customer');
      toast.success('Order cancelled successfully');
      setCancelOpen(false);
      loadOrder();
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to cancel order'));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <Loader text="Loading order details..." />;

  if (!order) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold text-slate-800">Order not found.</p>
        <Link to="/customer/orders" className="btn-primary mt-4">
          Back to My Orders
        </Link>
      </div>
    );
  }

  const activeStepIndex = ORDER_STATUS_FLOW.indexOf(order.orderStatus);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/customer/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Orders
        </Link>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4" />
            Print Receipt
          </button>
          {order.orderStatus === 'Pending' && (
            <button type="button" onClick={() => setCancelOpen(true)} className="btn-danger">
              <XCircle className="h-4 w-4" />
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {/* Header & Progress */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Order Invoice
            </p>
            <h1 className="mt-1 font-mono text-2xl font-bold text-slate-900">
              {order.orderNumber}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Placed on {formatDate(order.createdAt, true)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <PaymentStatusBadge status={order.paymentStatus} />
            <OrderStatusBadge status={order.orderStatus} />
          </div>
        </div>

        {/* Status Progress Bar */}
        {order.orderStatus === 'Cancelled' ? (
          <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            This order was <strong>Cancelled</strong>. Any reserved inventory has been restored.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-4 gap-2">
            {ORDER_STATUS_FLOW.map((step, idx) => {
              const reached = idx <= activeStepIndex;
              return (
                <div key={step} className="flex flex-col items-center text-center">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                      reached
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-300 bg-white text-slate-400'
                    }`}
                  >
                    {reached ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                  </div>
                  <span
                    className={`mt-1.5 text-xs font-semibold ${
                      reached ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {step}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Items & Shipping */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">Ordered Items</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {order.items.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-4 px-6 py-4">
                <div className="flex items-center gap-3.5">
                  <SafeImage
                    src={item.image}
                    alt={item.name}
                    className="h-14 w-14 rounded-lg bg-slate-100 object-cover"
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
          <div className="space-y-2 border-t border-slate-200 bg-slate-50 px-6 py-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Shipping Fee</span>
              <span>{order.shippingFee === 0 ? 'Free' : formatCurrency(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Total Amount</span>
              <span>{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-6 text-sm">
            <h2 className="text-base font-bold text-slate-900">Shipping &amp; Payment</h2>
            <div className="mt-3 space-y-1 text-slate-600">
              <p className="font-semibold text-slate-900">{order.shippingAddress.fullName}</p>
              <p>{order.shippingAddress.phone}</p>
              <p>{order.shippingAddress.street}</p>
              <p>
                {order.shippingAddress.city}
                {order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ''}{' '}
                {order.shippingAddress.postalCode}
              </p>
              <p>{order.shippingAddress.country}</p>
            </div>
            <div className="mt-4 border-t border-slate-200 pt-3">
              <p className="text-xs text-slate-500">Payment Method</p>
              <p className="font-semibold text-slate-900">
                {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online Payment (Demo)'}
              </p>
            </div>
            {order.notes && (
              <div className="mt-3 border-t border-slate-200 pt-3">
                <p className="text-xs text-slate-500">Order Notes</p>
                <p className="text-slate-700">{order.notes}</p>
              </div>
            )}
          </div>

          <div className="card p-6">
            <h2 className="text-base font-bold text-slate-900">Status History</h2>
            <ul className="mt-3 space-y-3 text-xs">
              {order.statusHistory.map((entry, idx) => (
                <li key={idx} className="border-l-2 border-blue-500 pl-3">
                  <p className="font-bold text-slate-900">{entry.status}</p>
                  {entry.note && <p className="text-slate-600">{entry.note}</p>}
                  <p className="text-slate-400">
                    {formatDate(entry.updatedAt, true)} • {entry.updatedByName}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={cancelOpen}
        title="Cancel Order"
        message={`Are you sure you want to cancel order ${order.orderNumber}?`}
        confirmLabel="Yes, Cancel Order"
        loading={cancelling}
        onConfirm={handleCancelOrder}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
