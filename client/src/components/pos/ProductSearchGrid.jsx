import { Search, AlertTriangle, Lock, Plus, Barcode, Trash2 } from 'lucide-react';
import { formatCurrency, getExpiryStatus } from '../../utils/formatters.js';
import StatusBadge from '../common/StatusBadge.jsx';

export default function ProductSearchGrid({
  searchInputRef,
  search,
  onSearchChange,
  onExactSubmit,
  categories,
  selectedCategory,
  onCategoryChange,
  products,
  isLoading,
  onAddToCart,
  canDelete = false,
  isDeleting = false,
  onDeleteProduct,
}) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && search.trim()) {
      e.preventDefault();
      onExactSubmit(search.trim());
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Search + Category Strip */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Scan barcode, type SKU or product name... (Press / or F2)"
            aria-label="Search products by SKU, barcode, or name"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 py-2.5 pl-10 pr-24 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
            <Barcode className="h-3 w-3" aria-hidden="true" />
            Enter
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {['ALL', ...categories].map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'border border-slate-300 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {cat === 'ALL' ? 'All Categories' : cat}
            </button>
          );
        })}
      </div>

      {/* Product Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">No matching products found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3 overflow-y-auto pr-0.5 max-h-[calc(100vh-15rem)]">
          {products.map((product) => {
            const expiry = getExpiryStatus(product.expiryDate);
            const blocked = product.isExpired || expiry.isExpired || product.stockQty <= 0;

            return (
              <div
                key={product._id}
                role="button"
                tabIndex={blocked ? -1 : 0}
                aria-disabled={blocked}
                onClick={() => {
                  if (!blocked) onAddToCart(product);
                }}
                onKeyDown={(e) => {
                  if (!blocked && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onAddToCart(product);
                  }
                }}
                className={`group relative flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                  blocked
                    ? 'cursor-not-allowed border-rose-500/30 bg-white/40 dark:bg-slate-900/40'
                    : 'cursor-pointer border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-900/75 hover:border-emerald-500/50 hover:bg-white dark:hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400'
                }`}
              >
                <div className={blocked ? 'opacity-60' : ''}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {product.sku} · {product.batchNumber}
                    </span>
                    <StatusBadge
                      tone={
                        product.stockQty <= 0
                          ? 'danger'
                          : product.isLowStock
                          ? 'warning'
                          : 'success'
                      }
                    >
                      {product.stockQty} left
                    </StatusBadge>
                  </div>

                  <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-300">
                    {product.name}
                  </h3>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className={blocked ? 'opacity-60' : ''}>
                    <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                      {formatCurrency(product.sellingPrice)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {product.category} · GST {product.taxRate}%
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(product.isExpired || expiry.isExpired) && (
                      <StatusBadge tone="danger">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Expired
                      </StatusBadge>
                    )}
                    {!product.isExpired && !expiry.isExpired && expiry.isExpiringSoon && (
                      <StatusBadge tone="warning">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        {expiry.label}
                      </StatusBadge>
                    )}
                    {!blocked && (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-colors">
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete/Archive SKU ${product.sku} (${product.name})?`)) {
                            onDeleteProduct(product);
                          }
                        }}
                        title={`Delete ${product.sku}`}
                        aria-label={`Delete ${product.name}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
