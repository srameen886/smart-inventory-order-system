import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Search, ArrowUpDown, History, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractErrorMessage } from '../../api/axiosInstance';
import { formatDate } from '../../utils/formatters';
import StockBadge from '../../components/products/StockBadge';
import Pagination from '../../components/common/Pagination';
import Loader from '../../components/common/Loader';

export default function AdminInventoryPage() {
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    outOfStockCount: 0,
    lowStockCount: 0,
    healthyCount: 0,
  });
  const [logs, setLogs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    mode: 'RESTOCK',
    quantity: 10,
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, logRes] = await Promise.all([
        adminApi.getInventoryOverview({ status: statusFilter, search, page, limit: 15 }),
        adminApi.getInventoryLogs({ limit: 15 }),
      ]);
      setProducts(invRes.data.data.products || []);
      setSummary(invRes.data.data.summary || {});
      setPagination(invRes.data.data.pagination || { page: 1, pages: 1 });
      setLogs(logRes.data.data.logs || []);
    } catch {
      toast.error('Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, page]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const openAdjustModal = (product, defaultMode = 'RESTOCK') => {
    setAdjustTarget(product);
    setAdjustForm({
      mode: defaultMode,
      quantity: 10,
      note: '',
    });
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    const qty = Math.abs(Number(adjustForm.quantity));
    if (!qty || qty <= 0) {
      toast.error('Enter a valid positive quantity');
      return;
    }

    const quantityChange = adjustForm.mode === 'DEDUCT' ? -qty : qty;
    const changeType = adjustForm.mode === 'RESTOCK' ? 'RESTOCK' : 'MANUAL_ADJUSTMENT';

    setSubmitting(true);
    try {
      await adminApi.adjustStock(adjustTarget._id, {
        quantityChange,
        changeType,
        note: adjustForm.note || (quantityChange > 0 ? 'Stock replenished' : 'Manual stock reduction'),
      });
      toast.success(`Stock updated for ${adjustTarget.name}`);
      setAdjustTarget(null);
      loadInventory();
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to adjust stock'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Smart Inventory Control</h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor stock thresholds, restock items, and inspect the complete stock movement audit log
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Products', value: summary.totalProducts, color: 'text-slate-900' },
          { label: 'Healthy Stock', value: summary.healthyCount, color: 'text-emerald-600' },
          { label: 'Low Stock Alerts', value: summary.lowStockCount, color: 'text-amber-600' },
          { label: 'Out of Stock', value: summary.outOfStockCount, color: 'text-red-600' },
        ].map((card) => (
          <div key={card.label} className="card p-5">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`mt-1 text-2xl font-bold ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Items' },
            { id: 'low_stock', label: 'Low Stock' },
            { id: 'out_of_stock', label: 'Out of Stock' },
            { id: 'in_stock', label: 'Healthy Stock' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or SKU..."
            className="input-field pl-9"
          />
        </div>
      </div>

      {/* Inventory Table */}
      {loading ? (
        <Loader text="Loading inventory..." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Product</th>
                  <th className="px-6 py-3">SKU</th>
                  <th className="px-6 py-3">Current Stock</th>
                  <th className="px-6 py-3">Low Threshold</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Stock Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {products.map((prod) => (
                  <tr key={prod._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{prod.name}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600">{prod.sku}</td>
                    <td className="px-6 py-3.5 font-bold text-slate-900">
                      {prod.stock} {prod.unit}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">{prod.lowStockThreshold}</td>
                    <td className="px-6 py-3.5">
                      <StockBadge stock={prod.stock} lowStockThreshold={prod.lowStockThreshold} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openAdjustModal(prod, 'RESTOCK')}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" />
                        Adjust Stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-6 pb-4">
            <Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Audit Log */}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
          <History className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900">Recent Inventory Movement Log</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Time</th>
                <th className="px-6 py-3">Product</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Change</th>
                <th className="px-6 py-3">Stock (Prev → New)</th>
                <th className="px-6 py-3">By / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    No inventory movement logs yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id}>
                    <td className="px-6 py-3 text-slate-500">{formatDate(log.createdAt, true)}</td>
                    <td className="px-6 py-3 font-medium text-slate-900">
                      {log.product?.name || log.productSnapshot?.name}
                    </td>
                    <td className="px-6 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {log.changeType}
                      </span>
                    </td>
                    <td
                      className={`px-6 py-3 font-bold ${
                        log.quantityChange > 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {log.quantityChange > 0 ? `+${log.quantityChange}` : log.quantityChange}
                    </td>
                    <td className="px-6 py-3 text-slate-700">
                      {log.previousStock} → <strong>{log.newStock}</strong>
                    </td>
                    <td className="px-6 py-3 text-slate-500">
                      {log.performedByName} {log.note ? `— ${log.note}` : ''}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Adjust Product Stock</h2>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
              <p className="font-semibold text-slate-900">{adjustTarget.name}</p>
              <p className="text-xs text-slate-500">
                SKU: {adjustTarget.sku} • Current Stock: <strong>{adjustTarget.stock}</strong>
              </p>
            </div>

            <form onSubmit={handleAdjustSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Adjustment Mode</label>
                <select
                  value={adjustForm.mode}
                  onChange={(e) => setAdjustForm({ ...adjustForm, mode: e.target.value })}
                  className="input-field"
                >
                  <option value="RESTOCK">Restock (Add Quantity +)</option>
                  <option value="DEDUCT">Manual Reduction (Deduct Quantity -)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustForm.quantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Reason / Note</label>
                <input
                  type="text"
                  value={adjustForm.note}
                  onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })}
                  placeholder="e.g., Supplier shipment #402 or Damaged items"
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Updating...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
