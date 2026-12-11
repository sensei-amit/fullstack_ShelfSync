import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Printer, FileDown, Wallet } from 'lucide-react';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCurrency, formatDateTime } from '../utils/formatters.js';
import { downloadSalePdfInvoice } from '../utils/pdfInvoice.js';
import GlassEdge from '../components/common/GlassEdge.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import ThermalReceipt from '../components/pos/ThermalReceipt.jsx';

export default function SalesHistoryPage() {
  const { user, isOwner } = useAuth();
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selectedSale, setSelectedSale] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['sales', page, search, paymentMethod, from, to],
    queryFn: async () => {
      const { data: res } = await api.get('/sales', {
        params: { page, limit: 15, search, paymentMethod, from, to },
      });
      return res;
    },
  });

  const sales = data?.sales || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };
  const summary = data?.summary || {
    totalBills: 0,
    totalCollected: 0,
    cashCollected: 0,
    upiCollected: 0,
    cardCollected: 0,
  };

  return (
    <div className="space-y-4">
      <div className="no-print">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
          Sales History & Receipts
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {isOwner
            ? 'All store invoices persisted in MongoDB with thermal reprint & PDF export.'
            : `Showing invoices billed by ${user?.name}.`}
        </p>
      </div>

      {/* Shift / Filtered Summary Banner */}
      <div className="no-print glass-card relative isolate overflow-hidden rounded-2xl p-4">
        <GlassEdge />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-500/15 p-2.5 text-emerald-600 dark:text-emerald-400">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isOwner ? 'Filtered Revenue Summary' : 'Personal Shift Summary'}
              </p>
              <p className="font-mono text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                {summary.totalBills} Bills · {formatCurrency(summary.totalCollected)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums">
            <StatusBadge tone="success">Cash: {formatCurrency(summary.cashCollected)}</StatusBadge>
            <StatusBadge tone="info">UPI: {formatCurrency(summary.upiCollected)}</StatusBadge>
            <StatusBadge tone="neutral">Card: {formatCurrency(summary.cardCollected)}</StatusBadge>
          </div>
        </div>
      </div>

      {/* Filters + Table */}
      <div className="no-print glass-card relative isolate overflow-hidden rounded-2xl p-4">
        <GlassEdge />

        <div className="relative grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Invoice # or customer..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by payment method"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="">All Payment Methods</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="SPLIT">Split</option>
          </select>

          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Filter from date"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-800 dark:text-slate-200"
          />

          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            aria-label="Filter to date"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-800 dark:text-slate-200"
          />
        </div>

        <div className="relative mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">Invoice #</th>
                <th className="py-2.5 pr-3">Date & Time</th>
                <th className="py-2.5 pr-3">Customer</th>
                <th className="py-2.5 pr-3">Cashier</th>
                <th className="py-2.5 pr-3">Payment</th>
                <th className="py-2.5 pr-3 text-right">GST</th>
                <th className="py-2.5 pr-3 text-right">Total</th>
                <th className="py-2.5 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No matching sales invoices found.
                  </td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale._id} className="hover:bg-slate-100/70 dark:hover:bg-slate-900/50">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {sale.invoiceNumber}
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-600 dark:text-slate-300">
                      {formatDateTime(sale.createdAt)}
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-900 dark:text-slate-100">
                      {sale.customerName}
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-600 dark:text-slate-300">
                      {sale.cashierId?.name || 'Staff'}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge tone="info">{sale.paymentMethod}</StatusBadge>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {formatCurrency(sale.totalTax)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-sm font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                      {formatCurrency(sale.grandTotal)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedSale(sale)}
                          title="Thermal Reprint"
                          aria-label={`Reprint thermal receipt ${sale.invoiceNumber}`}
                          className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-emerald-600 dark:hover:text-emerald-300 cursor-pointer"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadSalePdfInvoice(sale)}
                          title="Download PDF"
                          aria-label={`Download PDF ${sale.invoiceNumber}`}
                          className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
                        >
                          <FileDown className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="relative mt-4 flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Page {pagination.page} of {pagination.pages} ({pagination.total} invoices)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <ThermalReceipt sale={selectedSale} onClose={() => setSelectedSale(null)} />
    </div>
  );
}
