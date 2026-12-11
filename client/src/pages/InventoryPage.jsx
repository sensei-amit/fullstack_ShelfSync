import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Pencil, SlidersHorizontal, History, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCurrency, getExpiryStatus } from '../utils/formatters.js';
import GlassEdge from '../components/common/GlassEdge.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import ProductFormModal from '../components/inventory/ProductFormModal.jsx';
import StockAdjustModal from '../components/inventory/StockAdjustModal.jsx';
import StockAuditDrawer from '../components/inventory/StockAuditDrawer.jsx';

const FILTER_TABS = [
  { id: 'all', label: 'All Items' },
  { id: 'low_stock', label: 'Low Stock' },
  { id: 'expiring_soon', label: 'Expiring Soon (<30d)' },
  { id: 'expired', label: 'Expired' },
];

export default function InventoryPage() {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [auditTarget, setAuditTarget] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['products', search, filter],
    queryFn: async () => {
      const { data: res } = await api.get('/products', {
        params: { search, filter },
      });
      return res;
    },
  });

  const { data: supplierData } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data: res } = await api.get('/suppliers');
      return res.suppliers || [];
    },
    enabled: isOwner,
  });

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingProduct) {
        const { data: res } = await api.put(`/products/${editingProduct._id}`, payload);
        return res.product;
      }
      const { data: res } = await api.post('/products', payload);
      return res.product;
    },
    onSuccess: () => {
      toast.success(editingProduct ? 'Product updated' : 'Product created');
      setModalOpen(false);
      setEditingProduct(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['pos-products'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Save failed'),
  });

  const adjustMutation = useMutation({
    mutationFn: async ({ productId, type, quantity, note }) => {
      const { data: res } = await api.post(`/products/${productId}/adjust-stock`, {
        type,
        quantity,
        note,
      });
      return res.product;
    },
    onSuccess: () => {
      toast.success('Stock adjusted and logged');
      setAdjustTarget(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['pos-products'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Stock adjustment failed'),
  });

  const archiveMutation = useMutation({
    mutationFn: async (id) => {
      await api.delete(`/products/${id}`);
    },
    onSuccess: () => {
      toast.success('Product archived');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['pos-products'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  });

  const products = data?.products || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Inventory & Batch Control
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {isOwner
              ? 'Manage SKUs, FEFO batches, thresholds, and stock audit trails.'
              : 'Read-only stock & selling price lookup.'}
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Product
          </button>
        )}
      </div>

      {/* Filters + Search */}
      <div className="glass-card relative isolate overflow-hidden rounded-2xl p-4">
        <GlassEdge />
        <div className="relative flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'border border-slate-300 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, barcode, or name..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="relative mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">SKU / Batch</th>
                <th className="py-2.5 pr-3">Product</th>
                <th className="py-2.5 pr-3">Category</th>
                {isOwner && <th className="py-2.5 pr-3 text-right">Cost</th>}
                <th className="py-2.5 pr-3 text-right">Selling</th>
                <th className="py-2.5 pr-3 text-right">GST</th>
                <th className="py-2.5 pr-3 text-right">Stock</th>
                <th className="py-2.5 pr-3">Expiry</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
              {isLoading ? (
                <tr>
                  <td colSpan={isOwner ? 9 : 8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Loading inventory...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={isOwner ? 9 : 8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const expiry = getExpiryStatus(p.expiryDate);
                  return (
                    <tr key={p._id} className="hover:bg-slate-100/70 dark:hover:bg-slate-900/50">
                      <td className="py-3 pr-3 font-mono text-xs">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{p.sku}</p>
                        <p className="text-slate-500 dark:text-slate-400">{p.batchNumber}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{p.name}</p>
                        {p.supplierId?.name && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">{p.supplierId.name}</p>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-700 dark:text-slate-300">{p.category}</td>
                      {isOwner && (
                        <td className="py-3 pr-3 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                          {formatCurrency(p.costPrice)}
                        </td>
                      )}
                      <td className="py-3 pr-3 text-right font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatCurrency(p.sellingPrice)}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {p.taxRate}%
                      </td>
                      <td className="py-3 pr-3 text-right">
                        <StatusBadge
                          tone={
                            p.stockQty <= 0
                              ? 'danger'
                              : p.isLowStock
                              ? 'warning'
                              : 'success'
                          }
                        >
                          <span className="font-mono tabular-nums">{p.stockQty}</span>
                          <span className="text-[10px] opacity-75">/ {p.minThreshold}</span>
                        </StatusBadge>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge tone={expiry.tone}>{expiry.label}</StatusBadge>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setAuditTarget(p)}
                            title="Audit Trail"
                            aria-label={`View audit log for ${p.name}`}
                            className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-emerald-600 dark:hover:text-emerald-300 cursor-pointer"
                          >
                            <History className="h-4 w-4" />
                          </button>

                          {isOwner && (
                            <>
                              <button
                                type="button"
                                onClick={() => setAdjustTarget(p)}
                                title="Adjust Stock"
                                aria-label={`Adjust stock for ${p.name}`}
                                className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-amber-600 dark:hover:text-amber-300 cursor-pointer"
                              >
                                <SlidersHorizontal className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(p);
                                  setModalOpen(true);
                                }}
                                title="Edit Product"
                                aria-label={`Edit ${p.name}`}
                                className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Archive SKU ${p.sku}?`)) {
                                    archiveMutation.mutate(p._id);
                                  }
                                }}
                                title="Archive Product"
                                aria-label={`Archive ${p.name}`}
                                className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ProductFormModal
        isOpen={modalOpen}
        product={editingProduct}
        suppliers={supplierData}
        isSubmitting={saveMutation.isPending}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
        }}
        onSubmit={(payload) => saveMutation.mutate(payload)}
      />

      <StockAdjustModal
        product={adjustTarget}
        isSubmitting={adjustMutation.isPending}
        onClose={() => setAdjustTarget(null)}
        onSubmit={(payload) => adjustMutation.mutate(payload)}
      />

      <StockAuditDrawer product={auditTarget} onClose={() => setAuditTarget(null)} />
    </div>
  );
}
