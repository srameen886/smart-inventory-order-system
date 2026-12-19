import { ORDER_STATUS_COLORS, PAYMENT_STATUS_COLORS } from '../../utils/formatters';

export function OrderStatusBadge({ status }) {
  const cls = ORDER_STATUS_COLORS[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {status}
    </span>
  );
}

export function PaymentStatusBadge({ status }) {
  const cls = PAYMENT_STATUS_COLORS[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {status}
    </span>
  );
}
