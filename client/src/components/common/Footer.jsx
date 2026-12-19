import { Link } from 'react-router-dom';
import { Boxes } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="no-print border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <Boxes className="h-4 w-4 text-blue-600" />
          <span>Smart Inventory &amp; Order Management System</span>
        </div>
        <div className="flex items-center gap-5">
          <Link to="/products" className="hover:text-slate-900">
            Catalog
          </Link>
          <Link to="/login" className="hover:text-slate-900">
            Sign In
          </Link>
          <span>© {new Date().getFullYear()} University MERN Project</span>
        </div>
      </div>
    </footer>
  );
}
