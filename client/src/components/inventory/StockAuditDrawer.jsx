import { useQuery } from '@tanstack/react-query';
import { X, History } from 'lucide-react';
import api from '../../api/axios.js';
import { formatDateTime } from '../../utils/formatters.js';
import GlassEdge from '../common/GlassEdge.jsx';
import StatusBadge from '../common/StatusBadge.jsx';

export default function StockAuditDrawer({ product, onClose }) {
  const { data, isLoading } = useQuery({
    queryKey: ['product-logs', product?._id],
    queryFn: async () => {
      const { data: res } = await api.get(`/products/${product._id}/logs`);
      return res;
    },
    enabled: Boolean(product?._id),
  });

  if (!product) return null;

  const logs = data?.logs || [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75">
      <div className="glass-modal relative isolate flex h-full w-full max-w-lg flex-col overflow-hidden p-6">
        <GlassEdge />

        <div className="relative flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Stock Audit Trail
              </h2>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {product.sku} · {product.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit drawer"
            className="rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
          {isLoading ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Loading audit logs...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No stock movements logged yet.</p>
          ) : (
            logs.map((log) => (
              <div
                key={log._id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge tone={log.changeQty >= 0 ? 'success' : 'warning'}>
                    {log.type} ({log.changeQty >= 0 ? `+${log.changeQty}` : log.changeQty})
                  </StatusBadge>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {log.previousQty} → {log.newQty}
                  </span>
                </div>
                {log.note && (
                  <p className="mt-1.5 text-xs text-slate-800 dark:text-slate-200">{log.note}</p>
                )}
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>By {log.userId?.name || 'System'}</span>
                  <span>{formatDateTime(log.createdAt)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
