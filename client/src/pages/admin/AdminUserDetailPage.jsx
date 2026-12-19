import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Trash2,
  UserCheck,
  UserX,
  Calendar,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractErrorMessage } from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/common/StatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';
import Loader from '../../components/common/Loader';

export default function AdminUserDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminApi.getUserById(id);
      setDetails(data.data);
    } catch {
      toast.error('Failed to load customer details');
      setDetails(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleToggleActive = async () => {
    try {
      await adminApi.updateUserStatus(details.user._id, !details.user.isActive);
      toast.success(
        `Account ${details.user.isActive ? 'deactivated' : 'activated'} successfully`
      );
      loadDetails();
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to update status'));
    }
  };

  const handleDeleteUser = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteUser(details.user._id);
      toast.success('User permanently deleted');
      navigate('/admin/users');
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to delete user'));
      setDeleting(false);
    }
  };

  if (loading) return <Loader text="Loading customer profile..." />;

  if (!details) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold text-slate-800">Customer not found.</p>
        <Link to="/admin/users" className="btn-primary mt-4">
          Back to Customers
        </Link>
      </div>
    );
  }

  const { user, stats, orders } = details;
  const isSelf = user._id === currentUser?._id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Customers &amp; Users
        </Link>

        {!isSelf && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleToggleActive} className="btn-secondary">
              {user.isActive ? (
                <>
                  <UserX className="h-4 w-4 text-amber-600" />
                  Deactivate Account
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  Activate Account
                </>
              )}
            </button>
            <button type="button" onClick={() => setDeleteOpen(true)} className="btn-danger">
              <Trash2 className="h-4 w-4" />
              Delete User
            </button>
          </div>
        )}
      </div>

      {/* Customer Profile Card */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900">{user.name}</h1>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-blue-700">
                {user.role}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  user.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                }`}
              >
                {user.isActive ? 'Active' : 'Inactive'}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  user.isVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {user.isVerified ? 'Email Verified' : 'Unverified'}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-5 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-slate-400" />
                {user.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-slate-400" />
                {user.phone || 'No phone provided'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-400" />
                Joined {formatDate(user.createdAt)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Order Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: 'Total Orders', value: stats.totalOrders },
          { label: 'Pending Orders', value: stats.pendingOrders },
          { label: 'Completed Orders', value: stats.completedOrders },
          { label: 'Cancelled Orders', value: stats.cancelledOrders },
          { label: 'Total Spent', value: formatCurrency(stats.totalSpent) },
        ].map((item) => (
          <div key={item.label} className="card p-4">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Saved Addresses */}
      <div className="card p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <MapPin className="h-4 w-4 text-blue-600" />
          Saved Shipping Addresses
        </h2>
        {!user.addresses || user.addresses.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No saved addresses on file.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {user.addresses.map((addr) => (
              <div key={addr._id} className="rounded-lg border border-slate-200 p-4 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{addr.label}</span>
                  {addr.isDefault && (
                    <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                      Default
                    </span>
                  )}
                </div>
                <p className="mt-1 text-slate-700">{addr.fullName}</p>
                <p className="text-slate-500">{addr.phone}</p>
                <p className="text-slate-500">
                  {addr.street}, {addr.city} {addr.postalCode}, {addr.country}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Customer Order History */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Customer Order History</h2>
        </div>
        {orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            This customer has not placed any orders yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Order #</th>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Items</th>
                  <th className="px-6 py-3">Total</th>
                  <th className="px-6 py-3">Payment</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orders.map((order) => (
                  <tr key={order._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-mono font-semibold text-slate-900">
                      {order.orderNumber}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{formatDate(order.createdAt)}</td>
                    <td className="px-6 py-3.5 text-slate-600">{order.items.length} item(s)</td>
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className="px-6 py-3.5">
                      <PaymentStatusBadge status={order.paymentStatus} />
                    </td>
                    <td className="px-6 py-3.5">
                      <OrderStatusBadge status={order.orderStatus} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/admin/orders/${order._id}`}
                        className="font-semibold text-blue-600 hover:underline"
                      >
                        Manage Order
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={deleteOpen}
        title="Delete User Permanently"
        message={`Are you sure you want to permanently delete ${user.name} (${user.email})?`}
        confirmLabel="Delete User"
        loading={deleting}
        onConfirm={handleDeleteUser}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
