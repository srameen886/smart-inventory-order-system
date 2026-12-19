import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Package,
  ShoppingBag,
  Clock,
  CheckCircle2,
  XCircle,
  DollarSign,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { adminApi } from '../../api/adminApi';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { OrderStatusBadge } from '../../components/common/StatusBadge';
import Loader from '../../components/common/Loader';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const res = await adminApi.getDashboard();
        setData(res.data.data);
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  if (loading) return <Loader text="Loading Admin Dashboard..." />;
  if (!data) {
    return (
      <div className="card p-8 text-center text-sm text-red-600">
        Failed to load dashboard statistics.
      </div>
    );
  }

  const { kpis, sales, recentOrders, lowStockList } = data;

  const kpiCards = [
    {
      label: 'Total Registered Users',
      value: kpis.totalRegisteredUsers,
      sub: `${kpis.totalCustomers} customer(s)`,
      icon: Users,
      color: 'bg-blue-50 text-blue-600',
      to: '/admin/users',
    },
    {
      label: 'Available Products',
      value: kpis.availableProducts,
      sub: `${kpis.totalProducts} total • ${kpis.outOfStockProducts} out of stock`,
      icon: Package,
      color: 'bg-indigo-50 text-indigo-600',
      to: '/admin/products',
    },
    {
      label: 'Total Orders',
      value: kpis.totalOrders,
      sub: `${kpis.processingOrders} processing • ${kpis.shippedOrders} shipped`,
      icon: ShoppingBag,
      color: 'bg-slate-100 text-slate-700',
      to: '/admin/orders',
    },
    {
      label: 'Pending Orders',
      value: kpis.pendingOrders,
      sub: 'Awaiting fulfillment',
      icon: Clock,
      color: 'bg-amber-50 text-amber-600',
      to: '/admin/orders?status=Pending',
    },
    {
      label: 'Completed Orders',
      value: kpis.completedOrders,
      sub: 'Delivered successfully',
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-600',
      to: '/admin/orders?status=Delivered',
    },
    {
      label: 'Cancelled Orders',
      value: kpis.cancelledOrders,
      sub: 'Stock restored automatically',
      icon: XCircle,
      color: 'bg-red-50 text-red-600',
      to: '/admin/orders?status=Cancelled',
    },
    {
      label: 'Total Sales Revenue',
      value: formatCurrency(sales.totalRevenue),
      sub: `Delivered: ${formatCurrency(sales.completedRevenue)}`,
      icon: DollarSign,
      color: 'bg-emerald-50 text-emerald-700',
      to: '/admin/orders',
    },
    {
      label: 'Avg. Order Value',
      value: formatCurrency(sales.averageOrderValue),
      sub: `${kpis.lowStockProducts} low-stock alert(s)`,
      icon: TrendingUp,
      color: 'bg-purple-50 text-purple-600',
      to: '/admin/inventory',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of registered users, inventory availability, orders, and sales statistics
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/inventory" className="btn-secondary">
            Manage Stock
          </Link>
          <Link to="/admin/products" className="btn-primary">
            Manage Products
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map(({ label, value, sub, icon: Icon, color, to }) => (
          <Link
            key={label}
            to={to}
            className="card flex items-start justify-between p-5 transition hover:border-blue-300 hover:shadow-md"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{sub}</p>
            </div>
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
          </Link>
        ))}
      </div>

      {/* Sales Chart & Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Sales Statistics (Last 14 Days)</h2>
              <p className="text-xs text-slate-500">Daily revenue excluding cancelled orders</p>
            </div>
            <span className="text-sm font-bold text-emerald-700">
              {formatCurrency(sales.totalRevenue)} Total
            </span>
          </div>

          <div className="mt-6 h-64 w-full">
            {sales.dailySales.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No sales data recorded in the past 14 days yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sales.dailySales}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val) => [formatCurrency(val), 'Sales']}
                    contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0' }}
                  />
                  <Bar dataKey="sales" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Low Stock Widget */}
        <div className="card flex flex-col p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Low / Out of Stock
            </h2>
            <Link to="/admin/inventory" className="text-xs font-semibold text-blue-600 hover:underline">
              View All
            </Link>
          </div>

          {lowStockList.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">All products have healthy stock levels.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {lowStockList.map((prod) => (
                <div
                  key={prod._id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-semibold text-slate-900">{prod.name}</p>
                    <p className="text-xs text-slate-500">
                      SKU: {prod.sku} • Threshold: {prod.lowStockThreshold}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      prod.stock <= 0
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {prod.stock} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Recent Orders</h2>
          <Link to="/admin/orders" className="text-sm font-semibold text-blue-600 hover:underline">
            Manage All Orders →
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No orders placed yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Order #</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Total</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-mono font-semibold text-slate-900">
                      {order.orderNumber}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {order.user?.name || order.customerSnapshot?.name || 'Deleted User'}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">{formatDate(order.createdAt)}</td>
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className="px-6 py-3.5">
                      <OrderStatusBadge status={order.orderStatus} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/admin/orders/${order._id}`}
                        className="font-semibold text-blue-600 hover:underline"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
