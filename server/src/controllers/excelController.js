import ExcelJS from 'exceljs';
import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import StockLog from '../models/StockLog.js';
import { excelRowSchema } from '../validators/productValidator.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';

const HEADER_ALIASES = {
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
  tax: 'taxRate',
  stockqty: 'stockQty',
  stock: 'stockQty',
  qty: 'stockQty',
  quantity: 'stockQty',
  minthreshold: 'minThreshold',
  reorderlevel: 'minThreshold',
  batchnumber: 'batchNumber',
  batch: 'batchNumber',
  expirydate: 'expiryDate',
  expiry: 'expiryDate',
};

function normalizeHeader(raw) {
  const key = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return HEADER_ALIASES[key] || null;
}

function cellToPrimitive(val) {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val;
  if (typeof val === 'object') {
    if (val.result !== undefined) return val.result;
    if (val.text !== undefined) return val.text;
    if (Array.isArray(val.richText)) return val.richText.map((r) => r.text).join('');
  }
  return val;
}

function styleHeaderRow(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF22C55E' } },
    };
  });
}

async function streamWorkbook(res, workbook, filename) {
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}

export const importExcel = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please upload an Excel (.xlsx or .xls) workbook', 400);
  }

  const mode = req.body.mode === 'INSERT_ONLY' ? 'INSERT_ONLY' : 'UPSERT';
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(req.file.buffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet || worksheet.rowCount < 2) {
    throw new AppError('Excel worksheet is empty or missing data rows', 400);
  }

  const headerRow = worksheet.getRow(1);
  const columnMap = {};
  headerRow.eachCell((cell, colNumber) => {
    const mapped = normalizeHeader(cellToPrimitive(cell.value));
    if (mapped) columnMap[colNumber] = mapped;
  });

  const requiredCols = ['sku', 'name', 'category', 'costPrice', 'sellingPrice', 'stockQty'];
  const presentCols = new Set(Object.values(columnMap));
  const missingCols = requiredCols.filter((c) => !presentCols.has(c));
  if (missingCols.length > 0) {
    throw new AppError(
      `Missing required Excel column(s): ${missingCols.join(', ')}`,
      400
    );
  }

  const validRows = [];
  const failedRows = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const rawData = {};
    let hasAnyValue = false;
    for (const [colIdx, field] of Object.entries(columnMap)) {
      const value = cellToPrimitive(row.getCell(Number(colIdx)).value);
      if (value !== '' && value !== null && value !== undefined) {
        hasAnyValue = true;
      }
      rawData[field] = value;
    }

    if (!hasAnyValue) return;

    if (rawData.taxRate === '' || rawData.taxRate === undefined) rawData.taxRate = 0;
    if (rawData.minThreshold === '' || rawData.minThreshold === undefined) rawData.minThreshold = 5;
    if (rawData.batchNumber === '' || rawData.batchNumber === undefined) rawData.batchNumber = 'BATCH-01';

    const parsed = excelRowSchema.safeParse(rawData);
    if (!parsed.success) {
      failedRows.push({
        rowNumber,
        sku: String(rawData.sku || ''),
        name: String(rawData.name || ''),
        error: parsed.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; '),
        rawData,
      });
      return;
    }

    validRows.push({ rowNumber, data: parsed.data, rawData });
  });

  const batchId = `XLS-${Date.now()}`;
  let insertedCount = 0;
  let updatedCount = 0;
  const CHUNK_SIZE = 500;
  const seenSkusInFile = new Set();

  for (let i = 0; i < validRows.length; i += CHUNK_SIZE) {
    const chunk = validRows.slice(i, i + CHUNK_SIZE);
    const chunkSkus = chunk.map((r) => r.data.sku);
    const existingDocs = await Product.find({ sku: { $in: chunkSkus } })
      .select('_id sku stockQty')
      .lean();
    const existingMap = new Map(existingDocs.map((d) => [d.sku, d]));

    const bulkOps = [];
    const acceptedForChunk = [];

    for (const entry of chunk) {
      const { rowNumber, data, rawData } = entry;
      const existing = existingMap.get(data.sku);

      if (mode === 'INSERT_ONLY' && (existing || seenSkusInFile.has(data.sku))) {
        failedRows.push({
          rowNumber,
          sku: data.sku,
          name: data.name,
          error: 'Duplicate SKU in INSERT_ONLY mode',
          rawData,
        });
        continue;
      }

      seenSkusInFile.add(data.sku);
      const docFields = {
        sku: data.sku,
        name: data.name,
        category: data.category,
        costPrice: data.costPrice,
        sellingPrice: data.sellingPrice,
        taxRate: data.taxRate,
        stockQty: data.stockQty,
        minThreshold: data.minThreshold,
        batchNumber: data.batchNumber || 'BATCH-01',
        expiryDate: data.expiryDate || null,
        isActive: true,
      };
      if (data.barcode) {
        docFields.barcode = data.barcode;
      }

      if (mode === 'INSERT_ONLY') {
        bulkOps.push({ insertOne: { document: docFields } });
        acceptedForChunk.push({ sku: data.sku, previousQty: 0, newQty: data.stockQty, isUpdate: false });
      } else {
        bulkOps.push({
          updateOne: {
            filter: { sku: data.sku },
            update: { $set: docFields },
            upsert: true,
          },
        });
        acceptedForChunk.push({
          sku: data.sku,
          previousQty: existing ? existing.stockQty : 0,
          newQty: data.stockQty,
          isUpdate: Boolean(existing),
        });
      }
    }

    if (bulkOps.length === 0) continue;

    await Product.bulkWrite(bulkOps, { ordered: false });

    const persistedDocs = await Product.find({
      sku: { $in: acceptedForChunk.map((a) => a.sku) },
    })
      .select('_id sku')
      .lean();
    const idBySku = new Map(persistedDocs.map((d) => [d.sku, d._id]));

    const stockLogs = [];
    for (const item of acceptedForChunk) {
      if (item.isUpdate) updatedCount += 1;
      else insertedCount += 1;

      const productId = idBySku.get(item.sku);
      if (!productId) continue;

      stockLogs.push({
        productId,
        userId: req.user._id,
        type: 'EXCEL_IMPORT',
        changeQty: item.newQty - item.previousQty,
        previousQty: item.previousQty,
        newQty: item.newQty,
        note: `Excel ${mode} import (${req.file.originalname})`,
        referenceId: batchId,
      });
    }

    if (stockLogs.length > 0) {
      await StockLog.insertMany(stockLogs);
    }
  }

  res.json({
    success: true,
    mode,
    batchId,
    totalRows: validRows.length + failedRows.length,
    insertedCount,
    updatedCount,
    failedCount: failedRows.length,
    failedRows,
  });
});

export const downloadTemplate = asyncHandler(async (_req, res) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Inventory Import Template');

  sheet.columns = [
    { header: 'sku', key: 'sku', width: 16 },
    { header: 'barcode', key: 'barcode', width: 18 },
    { header: 'name', key: 'name', width: 28 },
    { header: 'category', key: 'category', width: 16 },
    { header: 'costPrice', key: 'costPrice', width: 12 },
    { header: 'sellingPrice', key: 'sellingPrice', width: 14 },
    { header: 'taxRate', key: 'taxRate', width: 10 },
    { header: 'stockQty', key: 'stockQty', width: 12 },
    { header: 'minThreshold', key: 'minThreshold', width: 14 },
    { header: 'batchNumber', key: 'batchNumber', width: 16 },
    { header: 'expiryDate', key: 'expiryDate', width: 16 },
  ];

  styleHeaderRow(sheet.getRow(1));

  sheet.addRow({
    sku: 'PHARM-AMOX-01',
    barcode: '8901234567890',
    name: 'Amoxicillin 500mg Strip (10s)',
    category: 'Pharmacy',
    costPrice: 54,
    sellingPrice: 85,
    taxRate: 12,
    stockQty: 60,
    minThreshold: 15,
    batchNumber: 'AMX-2026A',
    expiryDate: '2027-06-30',
  });
  sheet.addRow({
    sku: 'CAFE-OAT-01',
    barcode: '8909876543210',
    name: 'Barista Oat Milk 1L',
    category: 'Café',
    costPrice: 175,
    sellingPrice: 240,
    taxRate: 5,
    stockQty: 24,
    minThreshold: 8,
    batchNumber: 'OAT-DEC26',
    expiryDate: '2027-02-15',
  });

  await streamWorkbook(res, workbook, 'shelfsync-import-template.xlsx');
});

export const exportInventory = asyncHandler(async (_req, res) => {
  const products = await Product.find({ isActive: true })
    .populate('supplierId', 'name')
    .sort({ category: 1, name: 1 })
    .lean();

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Inventory Valuation');

  sheet.columns = [
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Name', key: 'name', width: 30 },
    { header: 'Category', key: 'category', width: 16 },
    { header: 'Batch', key: 'batchNumber', width: 14 },
    { header: 'Supplier', key: 'supplier', width: 24 },
    { header: 'Stock Qty', key: 'stockQty', width: 12 },
    { header: 'Cost Price', key: 'costPrice', width: 14 },
    { header: 'Selling Price', key: 'sellingPrice', width: 14 },
    { header: 'Tax %', key: 'taxRate', width: 10 },
    { header: 'Cost Valuation', key: 'costValuation', width: 16 },
    { header: 'Retail Valuation', key: 'retailValuation', width: 16 },
    { header: 'Expiry Date', key: 'expiryDate', width: 15 },
  ];

  styleHeaderRow(sheet.getRow(1));

  let totalUnits = 0;
  let totalCostVal = 0;
  let totalRetailVal = 0;

  for (const p of products) {
    const costValuation = p.stockQty * p.costPrice;
    const retailValuation = p.stockQty * p.sellingPrice;
    totalUnits += p.stockQty;
    totalCostVal += costValuation;
    totalRetailVal += retailValuation;

    sheet.addRow({
      sku: p.sku,
      name: p.name,
      category: p.category,
      batchNumber: p.batchNumber,
      supplier: p.supplierId?.name || 'Unassigned',
      stockQty: p.stockQty,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      taxRate: p.taxRate,
      costValuation,
      retailValuation,
      expiryDate: p.expiryDate ? new Date(p.expiryDate).toISOString().slice(0, 10) : 'N/A',
    });
  }

  const totalRow = sheet.addRow({
    sku: 'TOTAL',
    name: `${products.length} Active SKUs`,
    stockQty: totalUnits,
    costValuation: totalCostVal,
    retailValuation: totalRetailVal,
  });
  totalRow.font = { bold: true };

  ['costPrice', 'sellingPrice', 'costValuation', 'retailValuation'].forEach((colKey) => {
    sheet.getColumn(colKey).numFmt = '₹#,##0.00';
  });

  await streamWorkbook(res, workbook, 'shelfsync-inventory-valuation.xlsx');
});

export const exportLowStock = asyncHandler(async (_req, res) => {
  const products = await Product.find({
    isActive: true,
    $expr: { $lte: ['$stockQty', '$minThreshold'] },
  })
    .populate('supplierId', 'name contactPerson phone email')
    .sort({ stockQty: 1 })
    .lean();

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Low Stock Reorder');

  sheet.columns = [
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Product Name', key: 'name', width: 28 },
    { header: 'Category', key: 'category', width: 15 },
    { header: 'Current Stock', key: 'stockQty', width: 14 },
    { header: 'Min Threshold', key: 'minThreshold', width: 14 },
    { header: 'Suggested Reorder', key: 'suggestedOrder', width: 18 },
    { header: 'Unit Cost', key: 'costPrice', width: 12 },
    { header: 'Est. Restock Cost', key: 'estCost', width: 16 },
    { header: 'Supplier', key: 'supplier', width: 24 },
    { header: 'Supplier Phone', key: 'supplierPhone', width: 18 },
    { header: 'Supplier Email', key: 'supplierEmail', width: 24 },
  ];

  styleHeaderRow(sheet.getRow(1));

  for (const p of products) {
    const suggestedOrder = Math.max(p.minThreshold * 2 - p.stockQty, 10);
    sheet.addRow({
      sku: p.sku,
      name: p.name,
      category: p.category,
      stockQty: p.stockQty,
      minThreshold: p.minThreshold,
      suggestedOrder,
      costPrice: p.costPrice,
      estCost: suggestedOrder * p.costPrice,
      supplier: p.supplierId?.name || 'Unassigned',
      supplierPhone: p.supplierId?.phone || '-',
      supplierEmail: p.supplierId?.email || '-',
    });
  }

  ['costPrice', 'estCost'].forEach((colKey) => {
    sheet.getColumn(colKey).numFmt = '₹#,##0.00';
  });

  await streamWorkbook(res, workbook, 'shelfsync-low-stock-reorder.xlsx');
});

export const exportSales = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const match = {};
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      if (to.length <= 10) end.setHours(23, 59, 59, 999);
      match.createdAt.$lte = end;
    }
  }

  const sales = await Sale.find(match)
    .populate('cashierId', 'name')
    .sort({ createdAt: -1 })
    .lean();

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Sales Ledger');

  sheet.columns = [
    { header: 'Invoice #', key: 'invoiceNumber', width: 20 },
    { header: 'Date & Time', key: 'createdAt', width: 22 },
    { header: 'Cashier', key: 'cashier', width: 18 },
    { header: 'Customer', key: 'customerName', width: 20 },
    { header: 'Payment Method', key: 'paymentMethod', width: 16 },
    { header: 'Items Count', key: 'itemsCount', width: 12 },
    { header: 'Subtotal', key: 'subtotal', width: 14 },
    { header: 'Discount', key: 'totalDiscount', width: 14 },
    { header: 'GST Tax', key: 'totalTax', width: 14 },
    { header: 'Grand Total', key: 'grandTotal', width: 15 },
    { header: 'Est. Profit', key: 'profit', width: 15 },
  ];

  styleHeaderRow(sheet.getRow(1));

  let sumRevenue = 0;
  let sumProfit = 0;

  for (const s of sales) {
    const cogs = (s.items || []).reduce((acc, item) => acc + item.qty * item.unitCost, 0);
    const profit = s.grandTotal - s.totalTax - cogs;
    sumRevenue += s.grandTotal;
    sumProfit += profit;

    sheet.addRow({
      invoiceNumber: s.invoiceNumber,
      createdAt: new Date(s.createdAt).toLocaleString('en-IN'),
      cashier: s.cashierId?.name || 'Staff',
      customerName: s.customerName,
      paymentMethod: s.paymentMethod,
      itemsCount: (s.items || []).reduce((acc, i) => acc + i.qty, 0),
      subtotal: s.subtotal,
      totalDiscount: s.totalDiscount,
      totalTax: s.totalTax,
      grandTotal: s.grandTotal,
      profit,
    });
  }

  const totalRow = sheet.addRow({
    invoiceNumber: 'TOTAL',
    customerName: `${sales.length} Invoices`,
    grandTotal: sumRevenue,
    profit: sumProfit,
  });
  totalRow.font = { bold: true };

  ['subtotal', 'totalDiscount', 'totalTax', 'grandTotal', 'profit'].forEach((colKey) => {
    sheet.getColumn(colKey).numFmt = '₹#,##0.00';
  });

  await streamWorkbook(res, workbook, 'shelfsync-sales-ledger.xlsx');
});
