import { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import GlassEdge from '../components/common/GlassEdge.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';

const REQUIRED_HEADERS = ['sku', 'name', 'category', 'costPrice', 'sellingPrice', 'stockQty'];

const HEADER_NORMALIZER = {
  sku: 'sku',
  barcode: 'barcode',
  name: 'name',
  productname: 'name',
  category: 'category',
  costprice: 'costPrice',
  cost: 'costPrice',
  sellingprice: 'sellingPrice',
  price: 'sellingPrice',
  mrp: 'sellingPrice',
  taxrate: 'taxRate',
  gst: 'taxRate',
  stockqty: 'stockQty',
  stock: 'stockQty',
  qty: 'stockQty',
  minthreshold: 'minThreshold',
  batchnumber: 'batchNumber',
  batch: 'batchNumber',
  expirydate: 'expiryDate',
  expiry: 'expiryDate',
};

function normalizeHeaderKey(key) {
  const cleaned = String(key || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return HEADER_NORMALIZER[cleaned] || key;
}

export default function ExcelPipelinePage() {
  const queryClient = useQueryClient();

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewRows, setPreviewRows] = useState([]);
  const [headerError, setHeaderError] = useState('');
  const [mode, setMode] = useState('UPSERT');
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [salesFrom, setSalesFrom] = useState('');
  const [salesTo, setSalesTo] = useState('');
  const [downloadingKey, setDownloadingKey] = useState('');

  const handleFilePicked = async (file) => {
    if (!file) return;
    setImportResult(null);
    setHeaderError('');
    setPreviewRows([]);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      if (!firstSheet) {
        setHeaderError('No worksheet found inside workbook.');
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
      if (rawRows.length === 0) {
        setHeaderError('Workbook has no data rows.');
        return;
      }

      const normalizedRows = rawRows.map((row) => {
        const next = {};
        for (const [k, v] of Object.entries(row)) {
          next[normalizeHeaderKey(k)] = v instanceof Date ? v.toISOString().slice(0, 10) : v;
        }
        return next;
      });

      const availableHeaders = new Set(Object.keys(normalizedRows[0]));
      const missing = REQUIRED_HEADERS.filter((req) => !availableHeaders.has(req));
      if (missing.length > 0) {
        setHeaderError(`Missing required column(s): ${missing.join(', ')}`);
        setSelectedFile(null);
        return;
      }

      setSelectedFile(file);
      setPreviewRows(normalizedRows.slice(0, 10));
    } catch (err) {
      setHeaderError(`Could not parse Excel workbook: ${err.message}`);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || headerError) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('mode', mode);

      const { data } = await api.post('/excel/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setImportResult(data);
      toast.success(
        `Processed ${data.totalRows} rows (${data.insertedCount} inserted, ${data.updatedCount} updated)`
      );
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['pos-products'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Excel import failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadErrorReport = () => {
    if (!importResult?.failedRows?.length) return;
    const flatRows = importResult.failedRows.map((r) => ({
      rowNumber: r.rowNumber,
      sku: r.sku,
      name: r.name,
      error: r.error,
      ...(r.rawData || {}),
    }));
    const ws = XLSX.utils.json_to_sheet(flatRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Failed Rows');
    XLSX.writeFile(wb, `shelfsync-import-errors-${importResult.batchId}.xlsx`);
  };

  const handleExportDownload = async (key, endpoint, filename, params = {}) => {
    setDownloadingKey(key);
    try {
      const response = await api.get(endpoint, {
        params,
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Export failed');
    } finally {
      setDownloadingKey('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Excel (.xlsx) Pipeline Studio
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Client-validated workbook import into MongoDB & live ExcelJS financial/stock exports.
          </p>
        </div>

        <button
          type="button"
          disabled={downloadingKey === 'template'}
          onClick={() =>
            handleExportDownload(
              'template',
              '/excel/template',
              'shelfsync-import-template.xlsx'
            )
          }
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-emerald-500/50 cursor-pointer"
        >
          <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          Download Sample Template (.xlsx)
        </button>
      </div>

      {/* Upload & Preview Card */}
      <div className="glass-card relative isolate overflow-hidden rounded-2xl p-5">
        <GlassEdge diagonal />
        <div className="relative space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Bulk Inventory Import (.xlsx)
            </h2>

            <div className="flex items-center gap-4 text-xs text-slate-700 dark:text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  checked={mode === 'UPSERT'}
                  onChange={() => setMode('UPSERT')}
                  className="accent-emerald-500"
                />
                <span>Upsert (Update Existing SKUs)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  checked={mode === 'INSERT_ONLY'}
                  onChange={() => setMode('INSERT_ONLY')}
                  className="accent-emerald-500"
                />
                <span>Insert Only</span>
              </label>
            </div>
          </div>

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFilePicked(e.dataTransfer.files?.[0]);
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 p-8 text-center transition-colors hover:border-emerald-500/60"
          >
            <UploadCloud className="h-9 w-9 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
              {selectedFile ? selectedFile.name : 'Drag & drop .xlsx workbook here, or click to browse'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Required headers: sku, name, category, costPrice, sellingPrice, stockQty
            </p>
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => handleFilePicked(e.target.files?.[0])}
            />
          </label>

          {headerError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              <span>{headerError}</span>
            </div>
          )}

          {previewRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Previewing first {previewRows.length} rows
                </p>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleUpload}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                >
                  {uploading ? 'Importing to MongoDB...' : `Import Workbook (${mode})`}
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/70">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="p-2.5">SKU</th>
                      <th className="p-2.5">Name</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5 text-right">Cost</th>
                      <th className="p-2.5 text-right">Price</th>
                      <th className="p-2.5 text-right">Stock</th>
                      <th className="p-2.5">Expiry</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                    {previewRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-2.5 font-mono text-slate-800 dark:text-slate-200">{row.sku}</td>
                        <td className="p-2.5 text-slate-900 dark:text-slate-100">{row.name}</td>
                        <td className="p-2.5 text-slate-700 dark:text-slate-300">{row.category}</td>
                        <td className="p-2.5 text-right font-mono tabular-nums">{row.costPrice}</td>
                        <td className="p-2.5 text-right font-mono tabular-nums">{row.sellingPrice}</td>
                        <td className="p-2.5 text-right font-mono tabular-nums">{row.stockQty}</td>
                        <td className="p-2.5 font-mono text-slate-500 dark:text-slate-400">{row.expiryDate || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {importResult && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="success">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Inserted: {importResult.insertedCount}
                  </StatusBadge>
                  <StatusBadge tone="info">Updated: {importResult.updatedCount}</StatusBadge>
                  <StatusBadge tone={importResult.failedCount > 0 ? 'danger' : 'neutral'}>
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Failed: {importResult.failedCount}
                  </StatusBadge>
                </div>

                {importResult.failedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadErrorReport}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download Error Report (.xlsx)
                  </button>
                )}
              </div>

              {importResult.failedRows?.length > 0 && (
                <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs">
                  {importResult.failedRows.map((errRow, idx) => (
                    <p key={idx} className="py-1 text-rose-700 dark:text-rose-300">
                      Row {errRow.rowNumber} ({errRow.sku || 'No SKU'}): {errRow.error}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live MongoDB Workbook Exports */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="glass-card relative isolate flex flex-col justify-between overflow-hidden rounded-2xl p-5">
          <GlassEdge />
          <div className="relative">
            <FileSpreadsheet className="h-6 w-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              Inventory Valuation Workbook
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              All active MongoDB SKUs with cost valuation, retail valuation, and totals summary.
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingKey === 'inventory'}
            onClick={() =>
              handleExportDownload(
                'inventory',
                '/excel/export/inventory',
                'shelfsync-inventory-valuation.xlsx'
              )
            }
            className="relative mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-white dark:text-slate-100 hover:bg-emerald-500 hover:text-slate-950 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {downloadingKey === 'inventory' ? 'Generating...' : 'Export Inventory (.xlsx)'}
          </button>
        </div>

        <div className="glass-card relative isolate flex flex-col justify-between overflow-hidden rounded-2xl p-5">
          <GlassEdge />
          <div className="relative">
            <AlertTriangle className="h-6 w-6 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              Low-Stock Reorder Sheet
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              SKUs at or below minThreshold joined with supplier phone/email and suggested order qty.
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingKey === 'low-stock'}
            onClick={() =>
              handleExportDownload(
                'low-stock',
                '/excel/export/low-stock',
                'shelfsync-low-stock-reorder.xlsx'
              )
            }
            className="relative mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-white dark:text-slate-100 hover:bg-amber-500 hover:text-slate-950 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {downloadingKey === 'low-stock' ? 'Generating...' : 'Export Reorder List (.xlsx)'}
          </button>
        </div>

        <div className="glass-card relative isolate flex flex-col justify-between overflow-hidden rounded-2xl p-5">
          <GlassEdge />
          <div className="relative space-y-2.5">
            <FileSpreadsheet className="h-6 w-6 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Sales Ledger Workbook
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={salesFrom}
                onChange={(e) => setSalesFrom(e.target.value)}
                aria-label="Sales export from date"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
              />
              <input
                type="date"
                value={salesTo}
                onChange={(e) => setSalesTo(e.target.value)}
                aria-label="Sales export to date"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={downloadingKey === 'sales'}
            onClick={() =>
              handleExportDownload(
                'sales',
                '/excel/export/sales',
                'shelfsync-sales-ledger.xlsx',
                { from: salesFrom, to: salesTo }
              )
            }
            className="relative mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-white dark:text-slate-100 hover:bg-sky-500 hover:text-slate-950 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {downloadingKey === 'sales' ? 'Generating...' : 'Export Sales Ledger (.xlsx)'}
          </button>
        </div>
      </div>
    </div>
  );
}
