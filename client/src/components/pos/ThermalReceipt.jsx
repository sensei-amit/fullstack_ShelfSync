import { useState } from 'react';
import { Printer, FileDown, X } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../../utils/formatters.js';
import { downloadSalePdfInvoice } from '../../utils/pdfInvoice.js';
import GlassEdge from '../common/GlassEdge.jsx';

export default function ThermalReceipt({ sale, onClose }) {
  const [paperWidth, setPaperWidth] = useState('80mm');

  if (!sale) return null;

  return (
    <div className="print-only-container fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 overflow-y-auto">
      <div className="print-modal-shell glass-modal relative isolate w-full max-w-xl rounded-3xl p-5">
        <GlassEdge className="no-print" />

        {/* Toolbar (hidden on print) */}
        <div className="no-print relative flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Receipt & Invoice
            </h2>
            <p className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
              {sale.invoiceNumber}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-0.5">
              {['58mm', '80mm'].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setPaperWidth(size)}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs cursor-pointer ${
                    paperWidth === size
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Thermal
            </button>

            <button
              type="button"
              onClick={() => downloadSalePdfInvoice(sale)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt modal"
              className="rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Thermal Receipt Preview + Print Root */}
        <div className="print-receipt-wrap mt-4 flex justify-center overflow-x-auto py-1">
          <div
            id="thermal-receipt"
            data-paper={paperWidth}
            style={{ width: paperWidth }}
            className="rounded-lg border border-slate-200 bg-white p-3 font-mono text-[11px] leading-snug text-black shadow-xl"
          >
            <div className="border-b border-dashed border-black pb-2 text-center">
              <p className="text-sm font-bold tracking-tight">SHELFSYNC RETAIL</p>
              <p className="text-[10px]">POS & Inventory Tax Invoice</p>
              <p className="mt-1 text-[10px] font-semibold">{sale.invoiceNumber}</p>
              <p className="text-[10px]">{formatDateTime(sale.createdAt)}</p>
            </div>

            <div className="border-b border-dashed border-black py-1.5 text-[10px]">
              <p>Customer: {sale.customerName || 'Walk-in Customer'}</p>
              {sale.customerPhone && <p>Phone: {sale.customerPhone}</p>}
              <p>Cashier: {sale.cashierId?.name || 'Staff'}</p>
              <p>Payment: {sale.paymentMethod}</p>
            </div>

            <div className="border-b border-dashed border-black py-1.5">
              <div className="flex justify-between font-bold text-[10px] pb-1">
                <span>ITEM</span>
                <span>AMOUNT</span>
              </div>
              {(sale.items || []).map((item, idx) => (
                <div key={idx} className="mb-1.5">
                  <p className="font-semibold">{item.name}</p>
                  <div className="flex justify-between text-[10px]">
                    <span>
                      {item.qty} × {Number(item.unitPrice).toFixed(2)}
                      {item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}
                      {` [GST ${item.taxRate}%]`}
                    </span>
                    <span className="tabular-nums">{Number(item.lineTotal).toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-b border-dashed border-black py-1.5 space-y-0.5 text-[10px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(sale.subtotal)}</span>
              </div>
              {sale.totalDiscount > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatCurrency(sale.totalDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Total GST</span>
                <span className="tabular-nums">{formatCurrency(sale.totalTax)}</span>
              </div>
              <div className="flex justify-between pt-1 text-xs font-bold">
                <span>GRAND TOTAL</span>
                <span className="tabular-nums">{formatCurrency(sale.grandTotal)}</span>
              </div>
            </div>

            {sale.paymentMethod === 'CASH' && (
              <div className="border-b border-dashed border-black py-1.5 text-[10px]">
                <div className="flex justify-between">
                  <span>Cash Tendered</span>
                  <span>{formatCurrency(sale.paymentBreakdown?.amountTendered)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Change Returned</span>
                  <span>{formatCurrency(sale.paymentBreakdown?.changeReturned)}</span>
                </div>
              </div>
            )}

            {sale.paymentMethod === 'SPLIT' && (
              <div className="border-b border-dashed border-black py-1.5 text-[10px]">
                <p>Cash: {formatCurrency(sale.paymentBreakdown?.cash)}</p>
                <p>UPI: {formatCurrency(sale.paymentBreakdown?.upi)}</p>
                <p>Card: {formatCurrency(sale.paymentBreakdown?.card)}</p>
              </div>
            )}

            <div className="pt-2 text-center text-[10px]">
              <p>Thank you! Visit again.</p>
              <p>Powered by ShelfSync</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
