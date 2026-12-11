import { Minus, Plus, Trash2, ShoppingBag, CreditCard } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters.js';
import GlassEdge from '../common/GlassEdge.jsx';

export default function CheckoutCart({
  items,
  totals,
  customerName,
  customerPhone,
  onCustomerNameChange,
  onCustomerPhoneChange,
  onUpdateQty,
  onUpdateDiscount,
  onRemoveItem,
  onClearCart,
  onOpenPayment,
}) {
  return (
    <div className="glass-card relative isolate flex h-full flex-col overflow-hidden rounded-2xl p-4">
      <GlassEdge diagonal />
      <span aria-hidden="true" className="glass-grain pointer-events-none absolute inset-0 opacity-10" />

      <div className="relative flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">Active Bill</h2>
          <span className="rounded-md bg-slate-200 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
            {items.reduce((acc, i) => acc + i.qty, 0)} items
          </span>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:text-rose-500 dark:hover:text-rose-300 cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Customer inputs */}
      <div className="relative mt-3 grid grid-cols-2 gap-2">
        <input
          type="text"
          value={customerName}
          onChange={(e) => onCustomerNameChange(e.target.value)}
          placeholder="Walk-in Customer"
          aria-label="Customer name"
          className="rounded-lg border border-slate-300 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <input
          type="text"
          value={customerPhone}
          onChange={(e) => onCustomerPhoneChange(e.target.value)}
          placeholder="Phone (optional)"
          aria-label="Customer phone"
          className="rounded-lg border border-slate-300 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {/* Cart Items */}
      <div className="relative mt-3 flex-1 space-y-2 overflow-y-auto pr-0.5 max-h-[calc(100vh-27rem)] min-h-[180px]">
        {items.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 p-4 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">Cart is empty</p>
            <p className="mt-1 text-xs text-slate-500">Click any non-expired product or scan a barcode</p>
          </div>
        ) : (
          items.map((item) => {
            const gross = item.sellingPrice * item.qty;
            const disc = gross * ((item.discountPercent || 0) / 100);
            const taxable = gross - disc;
            const tax = taxable * (item.taxRate / 100);
            const lineTotal = taxable + tax;

            return (
              <div
                key={item._id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.name}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {formatCurrency(item.sellingPrice)} × {item.qty} · GST {item.taxRate}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item._id)}
                    aria-label={`Remove ${item.name}`}
                    className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item._id, item.qty - 1)}
                      aria-label="Decrease quantity"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-8 text-center font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      disabled={item.qty >= item.stockQty}
                      onClick={() => onUpdateQty(item._id, item.qty + 1)}
                      aria-label="Increase quantity"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] text-slate-500 dark:text-slate-400" htmlFor={`disc-${item._id}`}>
                      Disc%
                    </label>
                    <input
                      id={`disc-${item._id}`}
                      type="number"
                      min="0"
                      max="100"
                      value={item.discountPercent}
                      onChange={(e) => onUpdateDiscount(item._id, e.target.value)}
                      className="w-14 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-right font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none tabular-nums"
                    />
                  </div>

                  <p className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatCurrency(lineTotal)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Totals + Pay CTA */}
      <div className="relative mt-3 border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1.5 text-xs">
        <div className="flex justify-between text-slate-600 dark:text-slate-400">
          <span>Subtotal</span>
          <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
            {formatCurrency(totals.subtotal)}
          </span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400">
          <span>Discount</span>
          <span className="font-mono text-amber-600 dark:text-amber-300 tabular-nums">
            -{formatCurrency(totals.totalDiscount)}
          </span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400">
          <span>GST Tax</span>
          <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
            {formatCurrency(totals.totalTax)}
          </span>
        </div>
        <div className="flex items-baseline justify-between border-t border-slate-200 dark:border-slate-800 pt-2">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Grand Total</span>
          <span className="font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatCurrency(totals.grandTotal)}
          </span>
        </div>

        <button
          type="button"
          disabled={items.length === 0}
          onClick={onOpenPayment}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <CreditCard className="h-4 w-4" aria-hidden="true" />
          Collect Payment (F9)
        </button>
      </div>
    </div>
  );
}
