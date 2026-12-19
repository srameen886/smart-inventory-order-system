import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Boxes, Truck, BellRing } from 'lucide-react';
import { productApi } from '../../api/productApi';
import ProductCard from '../../components/products/ProductCard';
import Loader from '../../components/common/Loader';

export default function HomePage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [prodRes, catRes] = await Promise.all([
          productApi.getProducts({ limit: 8, sort: 'newest' }),
          productApi.getCategories(),
        ]);
        setProducts(prodRes.data.data.products || []);
        setCategories(catRes.data.data.categories || []);
      } catch {
        // Handled cleanly with empty state
      } finally {
        setLoading(false);
      }
    };
    loadHomeData();
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-300 ring-1 ring-blue-400/30">
              Real-Time Stock &amp; Order Tracking
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Smart Inventory &amp; Order Management System
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              Browse live inventory, place verified orders with automatic stock reservation, and
              track fulfillment from pending to delivery in real time.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/products" className="btn-primary px-6 py-3 text-base">
                Browse Catalog
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-lg border border-slate-600 bg-slate-800/60 px-6 py-3 text-base font-semibold text-white transition hover:bg-slate-800"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            {
              icon: Boxes,
              title: 'Live Stock Accuracy',
              desc: 'Atomic stock deduction prevents overselling at checkout.',
            },
            {
              icon: BellRing,
              title: 'Low-Stock Alerts',
              desc: 'Automatic threshold warnings and full inventory audit logs.',
            },
            {
              icon: Truck,
              title: 'Order Lifecycle',
              desc: 'Track Pending, Processing, Shipped, Delivered, or Cancelled.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified Security',
              desc: 'Email verification, password recovery, and SMTP alerts.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories Strip */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Shop by Category</h2>
            <Link to="/products" className="text-sm font-semibold text-blue-600 hover:text-blue-700">
              View all →
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {categories.map((cat) => (
              <Link
                key={cat._id}
                to={`/products?category=${cat._id}`}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-blue-500 hover:text-blue-600"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Latest Products */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Featured Products</h2>
            <p className="mt-1 text-sm text-slate-500">Live inventory synced with our warehouse</p>
          </div>
          <Link to="/products" className="btn-secondary">
            Explore Catalog
          </Link>
        </div>

        {loading ? (
          <Loader text="Loading products..." />
        ) : products.length === 0 ? (
          <div className="card mt-6 p-10 text-center text-sm text-slate-500">
            No products available yet. Log in as Admin to add products or run the seed script.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
