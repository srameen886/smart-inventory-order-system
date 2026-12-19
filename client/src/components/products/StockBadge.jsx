export default function StockBadge({ stock, lowStockThreshold = 10 }) {
  if (stock <= 0) {
    return (
      <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
        Out of Stock
      </span>
    );
  }
  if (stock <= lowStockThreshold) {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
        Low Stock ({stock} left)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      In Stock ({stock})
    </span>
  );
}
