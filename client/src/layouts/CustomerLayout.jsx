import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, ShoppingBag, User, ShoppingCart } from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';

const links = [
  { to: '/customer/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/customer/orders', label: 'My Orders', icon: ShoppingBag },
  { to: '/cart', label: 'Shopping Cart', icon: ShoppingCart },
  { to: '/customer/profile', label: 'Profile & Contacts', icon: User },
];

export default function CustomerLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
        <aside className="no-print w-full shrink-0 lg:w-60">
          <div className="card p-3">
            <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Customer Panel
            </p>
            <nav className="mt-1 flex flex-row gap-1 overflow-x-auto lg:flex-col">
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}
