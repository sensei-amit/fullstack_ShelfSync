import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import StockLog from '../models/StockLog.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function formatYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

async function generateInvoiceNumber(session, now) {
  const prefix = `INV-${formatYmd(now)}-`;
  const latest = await Sale.findOne({ invoiceNumber: { $regex: `^${prefix}` } })
    .sort({ invoiceNumber: -1 })
    .select('invoiceNumber')
    .session(session)
    .lean();

  let seq = 1;
  if (latest?.invoiceNumber) {
    const tail = Number.parseInt(latest.invoiceNumber.split('-').pop(), 10);
    if (!Number.isNaN(tail)) {
      seq = tail + 1;
    }
  }
  return `${prefix}${String(seq).padStart(4, '0')}`;
}

function stripCostFromSale(sale, role) {
  const obj = typeof sale.toObject === 'function' ? sale.toObject() : { ...sale };
  if (role === 'CASHIER' && Array.isArray(obj.items)) {
    obj.items = obj.items.map(({ unitCost: _removed, ...rest }) => rest);
  }
  return obj;
}

export const createSale = asyncHandler(async (req, res) => {
  const { customerName, customerPhone, items, paymentMethod, paymentBreakdown } = req.body;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const session = await mongoose.startSession();
  let createdSale;

  try {
    await session.withTransaction(async () => {
      const processedItems = [];
      const pendingLogs = [];
      let subtotal = 0;
      let totalDiscount = 0;
      let totalTax = 0;

      for (const item of items) {
        const updatedProduct = await Product.findOneAndUpdate(
          { _id: item.productId, isActive: true, stockQty: { $gte: item.qty } },
          { $inc: { stockQty: -item.qty } },
          { session, new: true }
        );

        if (!updatedProduct) {
          throw new AppError(
            `Insufficient stock or unavailable SKU for item: ${item.sku || item.productId}`,
            409
          );
        }

        if (updatedProduct.expiryDate && new Date(updatedProduct.expiryDate) < startOfToday) {
          throw new AppError(
            `Batch ${updatedProduct.batchNumber} of ${updatedProduct.name} is expired and cannot be sold`,
            400
          );
        }

        const grossLine = round2(updatedProduct.sellingPrice * item.qty);
        const discountPct = item.discountPercent || 0;
        const discountAmount = round2(grossLine * (discountPct / 100));
        const taxableAmount = round2(grossLine - discountAmount);
        const taxAmount = round2(taxableAmount * (updatedProduct.taxRate / 100));
        const lineTotal = round2(taxableAmount + taxAmount);

        subtotal = round2(subtotal + grossLine);
        totalDiscount = round2(totalDiscount + discountAmount);
        totalTax = round2(totalTax + taxAmount);

        processedItems.push({
          productId: updatedProduct._id,
          name: updatedProduct.name,
          sku: updatedProduct.sku,
          batchNumber: updatedProduct.batchNumber,
          qty: item.qty,
          unitCost: updatedProduct.costPrice,
          unitPrice: updatedProduct.sellingPrice,
          discountPercent: discountPct,
          discountAmount,
          taxRate: updatedProduct.taxRate,
          taxAmount,
          lineTotal,
        });

        pendingLogs.push({
          productId: updatedProduct._id,
          userId: req.user._id,
          type: 'SALE',
          changeQty: -item.qty,
          previousQty: updatedProduct.stockQty + item.qty,
          newQty: updatedProduct.stockQty,
          note: `POS Sale (${paymentMethod})`,
        });
      }

      const grandTotal = round2(subtotal - totalDiscount + totalTax);
      const breakdown = {
        cash: 0,
        upi: 0,
        card: 0,
        amountTendered: grandTotal,
        changeReturned: 0,
      };

      if (paymentMethod === 'CASH') {
        const tendered = Number(paymentBreakdown?.amountTendered ?? 0);
        if (tendered + 0.005 < grandTotal) {
          throw new AppError(
            `Cash tendered (₹${tendered.toFixed(2)}) is less than grand total (₹${grandTotal.toFixed(2)})`,
            400
          );
        }
        breakdown.cash = grandTotal;
        breakdown.amountTendered = round2(tendered);
        breakdown.changeReturned = round2(Math.max(0, tendered - grandTotal));
      } else if (paymentMethod === 'UPI') {
        breakdown.upi = grandTotal;
      } else if (paymentMethod === 'CARD') {
        breakdown.card = grandTotal;
      } else if (paymentMethod === 'SPLIT') {
        const cash = round2(Number(paymentBreakdown?.cash ?? 0));
        const upi = round2(Number(paymentBreakdown?.upi ?? 0));
        const card = round2(Number(paymentBreakdown?.card ?? 0));
        if (Math.abs(cash + upi + card - grandTotal) >= 0.01) {
          throw new AppError(
            `Split payment sum (₹${(cash + upi + card).toFixed(2)}) must match grand total (₹${grandTotal.toFixed(2)})`,
            400
          );
        }
        breakdown.cash = cash;
        breakdown.upi = upi;
        breakdown.card = card;
        breakdown.amountTendered = grandTotal;
        breakdown.changeReturned = 0;
      }

      const invoiceNumber = await generateInvoiceNumber(session, now);

      const [sale] = await Sale.create(
        [
          {
            invoiceNumber,
            cashierId: req.user._id,
            customerName: customerName || 'Walk-in Customer',
            customerPhone: customerPhone || '',
            items: processedItems,
            subtotal,
            totalDiscount,
            totalTax,
            grandTotal,
            paymentMethod,
            paymentBreakdown: breakdown,
            createdAt: now,
          },
        ],
        { session }
      );

      const logsWithRef = pendingLogs.map((log) => ({
        ...log,
        referenceId: invoiceNumber,
        createdAt: now,
      }));
      await StockLog.insertMany(logsWithRef, { session });

      createdSale = await Sale.findById(sale._id)
        .populate('cashierId', 'name role')
        .session(session);
    });
  } finally {
    await session.endSession();
  }

  res.status(201).json({
    success: true,
    sale: stripCostFromSale(createdSale, req.user.role),
  });
});

export const getSales = asyncHandler(async (req, res) => {
  const { page, limit, from, to, paymentMethod, search } = req.query;
  const match = {};

  if (req.user.role === 'CASHIER') {
    match.cashierId = req.user._id;
  }

  if (paymentMethod) {
    match.paymentMethod = paymentMethod;
  }

  if (from || to) {
    match.createdAt = {};
    if (from) {
      match.createdAt.$gte = new Date(from);
    }
    if (to) {
      const end = new Date(to);
      if (to.length <= 10) end.setHours(23, 59, 59, 999);
      match.createdAt.$lte = end;
    }
  }

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    match.$or = [{ invoiceNumber: regex }, { customerName: regex }, { customerPhone: regex }];
  }

  const skip = (page - 1) * limit;

  const [sales, total, summaryAgg] = await Promise.all([
    Sale.find(match)
      .populate('cashierId', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Sale.countDocuments(match),
    Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalBills: { $sum: 1 },
          totalCollected: { $sum: '$grandTotal' },
          cashCollected: { $sum: '$paymentBreakdown.cash' },
          upiCollected: { $sum: '$paymentBreakdown.upi' },
          cardCollected: { $sum: '$paymentBreakdown.card' },
        },
      },
    ]),
  ]);

  const summary = summaryAgg[0] || {
    totalBills: 0,
    totalCollected: 0,
    cashCollected: 0,
    upiCollected: 0,
    cardCollected: 0,
  };

  res.json({
    success: true,
    sales: sales.map((s) => stripCostFromSale(s, req.user.role)),
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
    summary,
  });
});

export const getSaleById = asyncHandler(async (req, res) => {
  const sale = await Sale.findById(req.params.id).populate('cashierId', 'name role').lean();
  if (!sale) {
    throw new AppError('Invoice not found', 404);
  }

  if (
    req.user.role === 'CASHIER' &&
    sale.cashierId?._id?.toString() !== req.user._id.toString()
  ) {
    throw new AppError('Forbidden: cashiers can only view their own shift invoices', 403);
  }

  res.json({
    success: true,
    sale: stripCostFromSale(sale, req.user.role),
  });
});
