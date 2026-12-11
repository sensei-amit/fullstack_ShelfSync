import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { IndianRupee, TrendingUp, PackageCheck, AlertTriangle } from 'lucide-react';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { formatCurrency } from '../utils/formatters.js';
import KpiCard from '../components/common/KpiCard.jsx';
import GlassEdge from '../components/common/GlassEdge.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';

const PIE_COLORS = ['#22C55E', '#38BDF8', '#F59E0B', '#A855F7', '#F43F5E'];

function formatTrendPeriod(period) {
  if (!period || typeof period !== 'string') return '';
  const parts = period.split('-');
  if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
  if (parts.length === 2) return `${parts[1]}-${parts[0]}`;
  return period;
}

export default function AnalyticsDashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [range, setRange] = useState('30d');
  const [deadDays, setDeadDays] = useState(30);

  const axisColor = isDark ? '#94A3B8' : '#475569';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = isDark
    ? { backgroundColor: '#0F172A', borderColor: '#334155', borderRadius: '12px', fontSize: '12px', color: '#F8FAFC' }
    : { backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '12px', fontSize: '12px', color: '#0F172A' };

  const { data: overview } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: async () => (await api.get('/analytics/overview')).data,
  });

  const { data: trendsData } = useQuery({
    queryKey: ['analytics', 'trends', range],
    queryFn: async () => (await api.get('/analytics/trends', { params: { range } })).data,
  });

  const { data: topData } = useQuery({
    queryKey: ['analytics', 'top-products'],
    queryFn: async () => (await api.get('/analytics/top-products')).data,
  });

  const { data: catData } = useQuery({
    queryKey: ['analytics', 'categories'],
    queryFn: async () => (await api.get('/analytics/categories')).data,
  });

  const { data: deadData } = useQuery({
    queryKey: ['analytics', 'dead-stock', deadDays],
    queryFn: async () =>
      (await api.get('/analytics/dead-stock', { params: { days: deadDays } })).data,
  });

  const inv = overview?.inventory || {};
  const sales = overview?.sales || {};
  const trends = trendsData?.trends || [];
  const topByUnits = topData?.byUnits || [];
  const categories = catData?.categories || [];
  const deadItems = deadData?.items || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Executive Financial Analytics
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Welcome back, {user?.username ? `@${user.username}` : user?.name} · Live MongoDB aggregation pipelines across revenue, COGS, margin, and stock velocity.
          </p>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Gross Revenue"
          value={formatCurrency(sales.grossRevenue)}
          subtitle={`${sales.totalOrders || 0} completed invoices`}
          icon={IndianRupee}
          tone="emerald"
        />
        <KpiCard
          title="Net Profit & Margin"
          value={formatCurrency(sales.netProfit)}
          subtitle={`${sales.profitMarginPct || 0}% net margin`}
          icon={TrendingUp}
          tone="sky"
        />
        <KpiCard
          title="Inventory Valuation"
          value={formatCurrency(inv.totalRetailValuation)}
          subtitle={`Cost: ${formatCurrency(inv.totalCostValuation)}`}
          icon={PackageCheck}
          tone="emerald"
        />
        <KpiCard
          title="Stock & Expiry Alerts"
          value={`${inv.lowStockCount || 0} Low · ${inv.expiringSoonCount || 0} Expiring`}
          subtitle={`${inv.expiredCount || 0} expired batches locked`}
          icon={AlertTriangle}
          tone="amber"
        />
      </div>

      {/* Trend Chart */}
      <div className="glass-card relative isolate overflow-hidden rounded-2xl p-5">
        <GlassEdge diagonal />
        <div className="relative mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Revenue & Net Profit Trend
          </h2>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1">
            {['7d', '30d', '12m'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRange(opt)}
                className={`rounded-lg px-3 py-1 font-mono text-xs cursor-pointer ${
                  range === opt
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="relative h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trends}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22C55E" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis
                dataKey="period"
                tickFormatter={formatTrendPeriod}
                stroke={axisColor}
                fontSize={11}
              />
              <YAxis stroke={axisColor} fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={formatTrendPeriod} />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue (₹)"
                stroke="#22C55E"
                fill="url(#revGrad)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="profit"
                name="Net Profit (₹)"
                stroke="#0EA5E9"
                fill="url(#profGrad)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top SKUs & Category Donut */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="glass-card relative isolate overflow-hidden rounded-2xl p-5">
          <GlassEdge />
          <h2 className="relative mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Top 5 Best-Selling SKUs (Units)
          </h2>
          <div className="relative h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topByUnits} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis type="number" stroke={axisColor} fontSize={11} />
                <YAxis type="category" dataKey="sku" stroke={axisColor} fontSize={11} width={105} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="unitsSold" name="Units Sold" fill="#22C55E" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card relative isolate overflow-hidden rounded-2xl p-5">
          <GlassEdge />
          <h2 className="relative mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Category Revenue & Margin
          </h2>
          <div className="relative grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="revenue"
                    nameKey="category"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {categories.map((entry, idx) => (
                      <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(val)} contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {categories.map((cat, idx) => (
                <div
                  key={cat.category}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{cat.category}</span>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-slate-900 dark:text-slate-100">{formatCurrency(cat.revenue)}</p>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      {cat.marginPct}% margin
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Dead Stock Table */}
      <div className="glass-card relative isolate overflow-hidden rounded-2xl p-5">
        <GlassEdge />
        <div className="relative mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Slow-Moving & Dead Stock ({deadDays}d zero sales)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Tied-up capital:{' '}
              <span className="font-mono font-semibold text-amber-600 dark:text-amber-300">
                {formatCurrency(deadData?.totalTiedUpCapital || 0)}
              </span>
            </p>
          </div>
          <select
            value={deadDays}
            onChange={(e) => setDeadDays(Number(e.target.value))}
            aria-label="Dead stock lookback window"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-800 dark:text-slate-200"
          >
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={60}>Last 60 days</option>
          </select>
        </div>

        <div className="relative overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">SKU</th>
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3 text-right">Stock Qty</th>
                <th className="py-2 pr-3 text-right">Unit Cost</th>
                <th className="py-2 text-right">Tied-Up Capital</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
              {deadItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500 dark:text-slate-400">
                    No dead stock found in the selected window.
                  </td>
                </tr>
              ) : (
                deadItems.map((item) => (
                  <tr key={item._id}>
                    <td className="py-2.5 pr-3 font-mono text-slate-700 dark:text-slate-300">{item.sku}</td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">{item.name}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge tone="neutral">{item.category}</StatusBadge>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{item.stockQty}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                      {formatCurrency(item.costPrice)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-amber-600 dark:text-amber-300 tabular-nums">
                      {formatCurrency(item.tiedUpCapital)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
