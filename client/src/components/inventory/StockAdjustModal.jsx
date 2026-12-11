import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import GlassEdge from '../common/GlassEdge.jsx';

const ADJUST_TYPES = [
  { value: 'RESTOCK', label: 'Restock (+)' },
  { value: 'SUPPLIER_RETURN', label: 'Supplier Return (-)' },
  { value: 'DAMAGED', label: 'Damaged (-)' },
  { value: 'WRITE_OFF', label: 'Write Off (-)' },
];

export default function StockAdjustModal({ product, isSubmitting, onClose, onSubmit }) {
  const [type, setType] = useState('RESTOCK');
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (product) {
      setType('RESTOCK');
      setQuantity('1');
      setNote('');
    }
  }, [product]);

  if (!product) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      productId: product._id,
      type,
      quantity: Number(quantity),
      note: note.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="glass-modal relative isolate w-full max-w-md overflow-hidden rounded-3xl p-6">
        <GlassEdge />

        <div className="relative flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">Adjust Stock</h2>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {product.sku} · Current: {product.stockQty} units
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close adjust stock modal"
            className="rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative mt-4 space-y-4">
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Adjustment Reason</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {ADJUST_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Quantity *</label>
            <input
              required
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Audit Note</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Received supplier invoice #442 or damaged bottle"
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
            >
              {isSubmitting ? 'Applying...' : 'Commit Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
