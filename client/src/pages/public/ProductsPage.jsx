import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { productApi } from '../../api/productApi';
import ProductCard from '../../components/products/ProductCard';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [stockStatus, setStockStatus] = useState(searchParams.get('stockStatus') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  useEffect(() => {
    productApi.getCategories().then((res) => {
      setCategories(res.data.data.categories || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const params = {
          page,
          limit: 12,
          sort,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(category ? { category } : {}),
          ...(stockStatus ? { stockStatus } : {}),
        };
        const { data } = await productApi.getProducts(params);
        setProducts(data.data.products || []);
        setPagination(data.data.pagination || { page: 1, pages: 1, total: 0 });
      } catch {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();

    const nextParams = new URLSearchParams();
    if (search.trim()) nextParams.set('search', search.trim());
    if (category) nextParams.set('category', category);
    if (stockStatus) nextParams.set('stockStatus', stockStatus);
    if (sort !== 'newest') nextParams.set('sort', sort);
    if (page > 1) nextParams.set('page', String(page));
    setSearchParams(nextParams, { replace: true });
  }, [search, category, stockStatus, sort, page, setSearchParams]);

  const handleReset = () => {
    setSearch('');
    setCategory('');
    setStockStatus('');
    setSort('newest');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Product Catalog</h1>
          <p className="mt-1 text-sm text-slate-500">
            Showing {pagination.total} product{pagination.total === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card mt-6 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by product name, SKU, or brand..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={stockStatus}
            onChange={(e) => {
              setStockStatus(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All Availability</option>
            <option value="in_stock">In Stock Only</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </div>

        {(search || category || stockStatus || sort !== 'newest') && (
          <div className="mt-3 flex items-center justify-end">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <Loader text="Loading catalog..." />
      ) : products.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No products match your filters"
            description="Try adjusting your search keywords or clearing active filters."
            action={
              <button type="button" onClick={handleReset} className="btn-primary">
                Reset Filters
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>

          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            onPageChange={(nextPage) => setPage(nextPage)}
          />
        </>
      )}
    </div>
  );
}
