import mongoose from 'mongoose';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatProductForRole(product, role, now) {
  const obj = typeof product.toObject === 'function' ? product.toObject() : { ...product };
  const expiryTime = obj.expiryDate ? new Date(obj.expiryDate).getTime() : null;
  const nowTime = now.getTime();
  const daysUntilExpiry = expiryTime !== null
    ? Math.ceil((expiryTime - nowTime) / (24 * 60 * 60 * 1000))
    : null;

  obj.isLowStock = obj.stockQty <= obj.minThreshold;
  obj.isExpired = expiryTime !== null && expiryTime < nowTime;
  obj.isExpiringSoon = expiryTime !== null && !obj.isExpired && (expiryTime - nowTime) <= THIRTY_DAYS_MS;
  obj.daysUntilExpiry = daysUntilExpiry;

  if (role === 'CASHIER') {
    delete obj.costPrice;
  }
  return obj;
}

export const getProducts = asyncHandler(async (req, res) => {
  const { search, category, filter, posMode } = req.query;
  const now = new Date();
  const soonCutoff = new Date(now.getTime() + THIRTY_DAYS_MS);

  const match = { isActive: true };

  if (category && category !== 'ALL') {
    match.category = category;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    match.$or = [{ sku: regex }, { barcode: regex }, { name: regex }, { category: regex }];
  }

  if (filter === 'low_stock') {
    match.$expr = { $lte: ['$stockQty', '$minThreshold'] };
  } else if (filter === 'expired') {
    match.expiryDate = { $ne: null, $lt: now };
  } else if (filter === 'expiring_soon') {
    match.expiryDate = { $ne: null, $gte: now, $lte: soonCutoff };
  }

  const useFefo = posMode === 'true' || Boolean(search);

  const pipeline = [
    { $match: match },
    {
      $lookup: {
        from: 'suppliers',
        localField: 'supplierId',
        foreignField: '_id',
        as: 'supplierDoc',
      },
    },
    {
      $addFields: {
        supplierId: {
          $cond: [
            { $gt: [{ $size: '$supplierDoc' }, 0] },
            {
              _id: { $arrayElemAt: ['$supplierDoc._id', 0] },
              name: { $arrayElemAt: ['$supplierDoc.name', 0] },
            },
            null,
          ],
        },
        _hasExpiry: { $cond: [{ $eq: ['$expiryDate', null] }, 1, 0] },
      },
    },
    { $project: { supplierDoc: 0 } },
    {
      $sort: useFefo
        ? { _hasExpiry: 1, expiryDate: 1, name: 1 }
        : { updatedAt: -1, name: 1 },
    },
    { $project: { _hasExpiry: 0 } },
  ];

  const rows = await Product.aggregate(pipeline);
  const products = rows.map((p) => formatProductForRole(p, req.user.role, now));

  const categories = await Product.distinct('category', { isActive: true });

  res.json({
    success: true,
    products,
    categories: categories.sort(),
  });
});

export const createProduct = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (!payload.barcode) {
    delete payload.barcode;
  }

  const session = await mongoose.startSession();
  let created;

  try {
    await session.withTransaction(async () => {
      const [product] = await Product.create([payload], { session });
      if (product.stockQty > 0) {
        await StockLog.create(
          [
            {
              productId: product._id,
              userId: req.user._id,
              type: 'RESTOCK',
              changeQty: product.stockQty,
              previousQty: 0,
              newQty: product.stockQty,
              note: 'Initial stock on SKU creation',
              referenceId: product.sku,
            },
          ],
          { session }
        );
      }
      created = product;
    });
  } finally {
    await session.endSession();
  }

  const populated = await created.populate('supplierId', 'name');
  res.status(201).json({
    success: true,
    product: formatProductForRole(populated, req.user.role, new Date()),
  });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const updates = { ...req.body };
  if (updates.barcode === '') {
    updates.$unset = { barcode: 1 };
    delete updates.barcode;
  }

  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    updates,
    { new: true, runValidators: true }
  ).populate('supplierId', 'name');

  if (!product) {
    throw new AppError('Product not found', 404);
  }

  res.json({
    success: true,
    product: formatProductForRole(product, req.user.role, new Date()),
  });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    { isActive: false },
    { new: true }
  );

  if (!product) {
    throw new AppError('Product not found', 404);
  }

  res.json({ success: true, message: `SKU ${product.sku} archived` });
});

export const adjustStock = asyncHandler(async (req, res) => {
  const { type, quantity, note } = req.body;
  const delta = type === 'RESTOCK' ? quantity : -quantity;

  const session = await mongoose.startSession();
  let updatedProduct;
  let logEntry;

  try {
    await session.withTransaction(async () => {
      const filter = { _id: req.params.id, isActive: true };
      if (delta < 0) {
        filter.stockQty = { $gte: quantity };
      }

      updatedProduct = await Product.findOneAndUpdate(
        filter,
        { $inc: { stockQty: delta } },
        { session, new: true }
      ).populate('supplierId', 'name');

      if (!updatedProduct) {
        const exists = await Product.findOne({ _id: req.params.id, isActive: true }).session(session);
        if (!exists) {
          throw new AppError('Product not found', 404);
        }
        throw new AppError(
          `Cannot deduct ${quantity} units from ${exists.sku}; only ${exists.stockQty} in stock.`,
          409
        );
      }

      const previousQty = updatedProduct.stockQty - delta;
      const [log] = await StockLog.create(
        [
          {
            productId: updatedProduct._id,
            userId: req.user._id,
            type,
            changeQty: delta,
            previousQty,
            newQty: updatedProduct.stockQty,
            note: note || `${type} adjustment`,
            referenceId: updatedProduct.sku,
          },
        ],
        { session }
      );
      logEntry = log;
    });
  } finally {
    await session.endSession();
  }

  res.json({
    success: true,
    product: formatProductForRole(updatedProduct, req.user.role, new Date()),
    log: logEntry,
  });
});

export const getProductLogs = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).select('_id name sku stockQty').lean();
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  const logs = await StockLog.find({ productId: req.params.id })
    .populate('userId', 'name role')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.json({ success: true, product, logs });
});
