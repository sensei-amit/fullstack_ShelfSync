import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Package,
  BarChart3,
  FileSpreadsheet,
  Receipt,
  Truck,
  Users,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import GlassEdge from '../common/GlassEdge.jsx';
import StatusBadge from '../common/StatusBadge.jsx';
import ThemeToggle from '../common/ThemeToggle.jsx';

const NAV_ITEMS = [
  { to: '/pos', label: 'POS Billing', icon: ShoppingCart, roles: ['OWNER', 'CASHIER'] },
  { to: '/inventory', label: 'Inventory & FEFO', icon: Package, roles: ['OWNER', 'CASHIER'] },
  { to: '/sales', label: 'Sales History', icon: Receipt, roles: ['OWNER', 'CASHIER'] },
  { to: '/dashboard', label: 'Analytics', icon: BarChart3, roles: ['OWNER'] },
  { to: '/excel-pipeline', label: 'Excel Pipeline', icon: FileSpreadsheet, roles: ['OWNER'] },
  { to: '/suppliers', label: 'Suppliers', icon: Truck, roles: ['OWNER'] },
  { to: '/staff', label: 'Staff Access', icon: Users, roles: ['OWNER'] },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between px-2 pb-5 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 font-mono font-bold text-sm">
              SS
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                ShelfSync
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">POS & Inventory</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeToggle className="hidden lg:inline-flex" />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <nav className="space-y-1" aria-label="Main navigation">
          {visibleNav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-50 border border-transparent'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-200 dark:border-slate-800/90 pt-4">
        <div className="mb-3 rounded-xl bg-white/75 dark:bg-slate-900/70 p-3 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-7 w-7 shrink-0 rounded-lg object-cover"
                />
              ) : null}
              <div className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                  {user?.name}
                </span>
                {user?.username && (
                  <span className="block truncate font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                    @{user.username}
                  </span>
                )}
              </div>
            </div>
            <StatusBadge tone={user?.role === 'OWNER' ? 'success' : 'info'}>
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {user?.role}
            </StatusBadge>
          </div>
          <p className="mt-1.5 truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="shelfsync-backdrop min-h-screen text-slate-900 dark:text-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block lg:w-64 lg:shrink-0 p-3">
        <div className="glass-chrome relative isolate sticky top-3 h-[calc(100vh-1.5rem)] overflow-hidden rounded-2xl">
          <GlassEdge />
          {navContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 dark:bg-slate-950/75"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="glass-modal relative isolate z-10 h-full w-72 overflow-hidden">
            <GlassEdge />
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 p-3 pb-0 lg:hidden">
          <div className="glass-chrome relative isolate flex items-center justify-between overflow-hidden rounded-2xl px-4 py-2.5">
            <GlassEdge />
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="font-semibold text-slate-900 dark:text-slate-50">ShelfSync</span>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <StatusBadge tone={user?.role === 'OWNER' ? 'success' : 'info'}>
                {user?.role}
              </StatusBadge>
            </div>
          </div>
        </header>

        <main className="flex-1 p-3 lg:p-5">
          <div className="no-print mb-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/50 px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300">
            <span>
              Welcome back,{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-50">
                {user?.username ? `@${user.username}` : user?.name}
              </strong>
            </span>
            <span className="hidden sm:inline font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {user?.email}
            </span>
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
