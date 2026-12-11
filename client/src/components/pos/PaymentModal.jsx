import { useState, useEffect } from 'react';
import { X, Banknote, Smartphone, CreditCard, Split } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters.js';
import GlassEdge from '../common/GlassEdge.jsx';

const METHODS = [
  { id: 'CASH', label: 'Cash', icon: Banknote },
  { id: 'UPI', label: 'UPI', icon: Smartphone },
  { id: 'CARD', label: 'Card', icon: CreditCard },
  { id: 'SPLIT', label: 'Split', icon: Split },
];

export default function PaymentModal({
  isOpen,
  grandTotal,
  isSubmitting,
  onClose,
  onConfirm,
}) {
  const [method, setMethod] = useState('CASH');
  const [amountTendered, setAmountTendered] = useState('');
  const [splitCash, setSplitCash] = useState('0');
  const [splitUpi, setSplitUpi] = useState('0');
  const [splitCard, setSplitCard] = useState('0');

  useEffect(() => {
    if (isOpen) {
      setMethod('CASH');
      setAmountTendered(String(Math.ceil(grandTotal)));
      setSplitCash(String(grandTotal.toFixed(2)));
      setSplitUpi('0');
      setSplitCard('0');
    }
  }, [isOpen, grandTotal]);

  if (!isOpen) return null;

  const tenderedNum = Number(amountTendered) || 0;
  const changeDue = Math.max(0, tenderedNum - grandTotal);

  const sCash = Number(splitCash) || 0;
  const sUpi = Number(splitUpi) || 0;
  const sCard = Number(splitCard) || 0;
  const splitRemaining = grandTotal - (sCash + sUpi + sCard);

  const canSubmit =
    method === 'UPI' ||
    method === 'CARD' ||
    (method === 'CASH' && tenderedNum + 0.005 >= grandTotal) ||
    (method === 'SPLIT' && Math.abs(splitRemaining) < 0.01);

  const quickCashNotes = [
    Math.ceil(grandTotal),
    100,
    200,
    500,
    1000,
    2000,
  ].filter((v, idx, arr) => v >= grandTotal && arr.indexOf(v) === idx).slice(0, 5);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit || isSubmitting) return;

    const paymentBreakdown =
      method === 'CASH'
        ? { amountTendered: tenderedNum }
        : method === 'SPLIT'
        ? { cash: sCash, upi: sUpi, card: sCard }
        : {};

    onConfirm({ paymentMethod: method, paymentBreakdown });
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="glass-modal relative isolate w-full max-w-md overflow-hidden rounded-3xl p-6">
        <GlassEdge />

        <div className="relative flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              Complete Payment
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Atomic checkout & inventory deduction
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative mt-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-3.5 text-center">
            <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Payable Grand Total
            </p>
            <p className="mt-1 font-mono text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatCurrency(grandTotal)}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {METHODS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMethod(id)}
                className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  method === id
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-800 bg-white/75 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {method === 'CASH' && (
            <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/60 p-3.5">
              <div className="flex flex-wrap gap-1.5">
                {quickCashNotes.map((note) => (
                  <button
                    key={note}
                    type="button"
                    onClick={() => setAmountTendered(String(note))}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-mono text-xs text-slate-800 dark:text-slate-200 hover:border-emerald-500 cursor-pointer"
                  >
                    ₹{note}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400" htmlFor="cash-tendered">
                  Amount Tendered (₹)
                </label>
                <input
                  id="cash-tendered"
                  type="number"
                  step="0.01"
                  min="0"
                  value={amountTendered}
                  onChange={(e) => setAmountTendered(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-base text-slate-900 dark:text-slate-50 focus:border-emerald-500 focus:outline-none tabular-nums"
                />
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">Change Due</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {formatCurrency(changeDue)}
                </span>
              </div>
            </div>
          )}

          {method === 'SPLIT' && (
            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/60 p-3.5">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-400" htmlFor="split-cash">
                    Cash
                  </label>
                  <input
                    id="split-cash"
                    type="number"
                    step="0.01"
                    min="0"
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-400" htmlFor="split-upi">
                    UPI
                  </label>
                  <input
                    id="split-upi"
                    type="number"
                    step="0.01"
                    min="0"
                    value={splitUpi}
                    onChange={(e) => setSplitUpi(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-400" htmlFor="split-card">
                    Card
                  </label>
                  <input
                    id="split-card"
                    type="number"
                    step="0.01"
                    min="0"
                    value={splitCard}
                    onChange={(e) => setSplitCard(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-600 dark:text-slate-400">Remaining Balance</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    Math.abs(splitRemaining) < 0.01
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {formatCurrency(splitRemaining)}
                </span>
              </div>
            </div>
          )}

          {(method === 'UPI' || method === 'CARD') && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/60 p-3.5 text-center text-xs text-slate-700 dark:text-slate-300">
              Confirm {method} payment terminal settlement of{' '}
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                {formatCurrency(grandTotal)}
              </span>
              .
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel (Esc)
            </button>
            <button
              type="submit"
              disabled={!canSubmit || isSubmitting}
              className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Processing...' : 'Confirm & Print'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
