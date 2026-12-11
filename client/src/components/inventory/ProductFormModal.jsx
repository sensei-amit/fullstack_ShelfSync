import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import GlassEdge from '../common/GlassEdge.jsx';

const TAX_SLABS = [0, 5, 12, 18, 28];

const EMPTY_FORM = {
  sku: '',
  barcode: '',
  name: '',
  category: '',
  supplierId: '',
  costPrice: '',
  sellingPrice: '',
  taxRate: 12,
  stockQty: 0,
  minThreshold: 5,
  batchNumber: 'BATCH-01',
  expiryDate: '',
};

const INPUT_CLS =
  'mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100';

export default function ProductFormModal({
  isOpen,
  product,
  suppliers,
  isSubmitting,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!isOpen) return;
    if (product) {
      setForm({
        sku: product.sku || '',
        barcode: product.barcode || '',
        name: product.name || '',
        category: product.category || '',
        supplierId: product.supplierId?._id || product.supplierId || '',
        costPrice: product.costPrice ?? '',
        sellingPrice: product.sellingPrice ?? '',
        taxRate: product.taxRate ?? 0,
        stockQty: product.stockQty ?? 0,
        minThreshold: product.minThreshold ?? 5,
        batchNumber: product.batchNumber || 'BATCH-01',
        expiryDate: product.expiryDate
          ? new Date(product.expiryDate).toISOString().slice(0, 10)
          : '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [isOpen, product]);

  if (!isOpen) return null;

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      sku: form.sku.trim(),
      barcode: form.barcode.trim(),
      name: form.name.trim(),
      category: form.category.trim(),
      supplierId: form.supplierId || null,
      costPrice: Number(form.costPrice),
      sellingPrice: Number(form.sellingPrice),
      taxRate: Number(form.taxRate),
      stockQty: Number(form.stockQty),
      minThreshold: Number(form.minThreshold),
      batchNumber: form.batchNumber.trim() || 'BATCH-01',
      expiryDate: form.expiryDate || null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 overflow-y-auto">
      <div className="glass-modal relative isolate w-full max-w-2xl overflow-hidden rounded-3xl p-6">
        <GlassEdge />

        <div className="relative flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            {product ? `Edit ${product.sku}` : 'Add New Product SKU'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product modal"
            className="rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">SKU *</label>
            <input
              required
              disabled={Boolean(product)}
              value={form.sku}
              onChange={setField('sku')}
              placeholder="PH-AMX500-A"
              className={`${INPUT_CLS} font-mono disabled:opacity-50`}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Barcode (Optional)</label>
            <input
              value={form.barcode}
              onChange={setField('barcode')}
              placeholder="8901234567890"
              className={`${INPUT_CLS} font-mono`}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-600 dark:text-slate-400">Product Name *</label>
            <input
              required
              value={form.name}
              onChange={setField('name')}
              placeholder="Amoxicillin 500mg Capsules (10s)"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Category *</label>
            <input
              required
              value={form.category}
              onChange={setField('category')}
              placeholder="Pharmacy / Café / Retail"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Supplier</label>
            <select value={form.supplierId} onChange={setField('supplierId')} className={INPUT_CLS}>
              <option value="">Unassigned</option>
              {(suppliers || []).map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Cost Price (₹) *</label>
            <input
              required
              type="number"
              step="0.01"
              min="0"
              value={form.costPrice}
              onChange={setField('costPrice')}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Selling Price (₹) *</label>
            <input
              required
              type="number"
              step="0.01"
              min="0"
              value={form.sellingPrice}
              onChange={setField('sellingPrice')}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">GST Tax Slab (%)</label>
            <select value={form.taxRate} onChange={setField('taxRate')} className={`${INPUT_CLS} font-mono`}>
              {TAX_SLABS.map((slab) => (
                <option key={slab} value={slab}>
                  {slab}% GST
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Batch Number</label>
            <input value={form.batchNumber} onChange={setField('batchNumber')} className={`${INPUT_CLS} font-mono`} />
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Stock Quantity *</label>
            <input
              required
              disabled={Boolean(product)}
              type="number"
              min="0"
              value={form.stockQty}
              onChange={setField('stockQty')}
              className={`${INPUT_CLS} font-mono disabled:opacity-50 tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400">Min Threshold *</label>
            <input
              required
              type="number"
              min="0"
              value={form.minThreshold}
              onChange={setField('minThreshold')}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-600 dark:text-slate-400">Expiry Date (Optional)</label>
            <input type="date" value={form.expiryDate} onChange={setField('expiryDate')} className={`${INPUT_CLS} font-mono`} />
          </div>

          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
            >
              {isSubmitting ? 'Saving...' : product ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
